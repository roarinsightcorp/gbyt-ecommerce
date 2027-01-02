from collections import defaultdict
from pathlib import PurePosixPath

from django.core.management.base import BaseCommand, CommandError

from apps.catalog.models import ProductMedia
from apps.catalog.storage import (
    bucket_configured,
    get_storage_client,
    list_bucket_keys,
)


class Command(BaseCommand):
    help = (
        "Match the media bucket (Railway storage) with ProductMedia rows in "
        "the database. Runs as a dry run unless --apply is given."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--apply",
            action="store_true",
            help="Write the matched keys to the database. Dry run otherwise.",
        )

    def handle(self, *args, **options):
        apply = options["apply"]

        if not bucket_configured():
            raise CommandError(
                "The media bucket is not configured. Set AWS_ENDPOINT_URL, "
                "AWS_S3_BUCKET_NAME, AWS_ACCESS_KEY_ID and "
                "AWS_SECRET_ACCESS_KEY."
            )

        self.stdout.write("Listing bucket objects...")
        bucket_keys = list_bucket_keys(get_storage_client())
        bucket_key_set = set(bucket_keys)

        by_name: dict[str, list[str]] = defaultdict(list)
        for key in bucket_keys:
            by_name[PurePosixPath(key).name].append(key)

        rows = list(
            ProductMedia.objects.select_related("product").order_by("id")
        )

        matched = 0
        renamed = 0
        unmatched_rows = []
        used_keys = set()

        for row in rows:
            current_key = (
                (row.storage_key or "").strip("/")
                or (row.url or "").strip("/")
            )

            found_key = None
            note = ""

            if current_key and current_key in bucket_key_set:
                found_key = current_key
            elif current_key:
                name = PurePosixPath(current_key).name
                candidates = by_name.get(name, [])
                if len(candidates) == 1:
                    found_key = candidates[0]
                    note = f"(matched by file name, was '{current_key}')"
                elif len(candidates) > 1:
                    note = (
                        f"(ambiguous file name '{name}': "
                        f"{', '.join(candidates)})"
                    )

            if found_key is None:
                unmatched_rows.append((row, current_key, note))
                continue

            matched += 1
            used_keys.add(found_key)

            if found_key != current_key or (row.storage_key or "") != found_key:
                renamed += 1
                self.stdout.write(
                    f"MATCH  #{row.id} product={row.product_id} "
                    f"'{current_key}' -> '{found_key}' {note}".rstrip()
                )
                if apply:
                    row.storage_key = found_key
                    if (row.url or "").startswith("catalog/"):
                        row.url = found_key
                    row.save(update_fields=["storage_key", "url"])
            else:
                self.stdout.write(
                    f"OK     #{row.id} product={row.product_id} "
                    f"'{found_key}'"
                )

        if unmatched_rows:
            self.stdout.write("")
            self.stdout.write("Rows with no bucket object:")
            for row, current_key, note in unmatched_rows:
                self.stdout.write(
                    f"  #{row.id} product={row.product_id} "
                    f"'{current_key}' {note}".rstrip()
                )

        unused_keys = [key for key in bucket_keys if key not in used_keys]
        if unused_keys:
            self.stdout.write("")
            self.stdout.write("Bucket objects not used by any row:")
            for key in unused_keys:
                self.stdout.write(f"  {key}")

        self.stdout.write("")
        self.stdout.write(
            f"Rows: {matched} matched of {len(rows)} | "
            f"{len(unmatched_rows)} unmatched | "
            f"{renamed} need a key update | "
            f"Bucket objects: {len(bucket_keys)}"
        )

        if apply:
            self.stdout.write(self.style.SUCCESS("Changes written to the database."))
        else:
            self.stdout.write(
                "Dry run only. Run again with --apply to write the changes."
            )
