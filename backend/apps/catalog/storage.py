import boto3
from botocore.config import Config
from django.conf import settings


def bucket_configured() -> bool:
    """
    True when the Railway storage bucket (S3-compatible) is configured.

    The bucket is private. Files are read through the backend media proxy.
    """
    return bool(
        getattr(settings, "AWS_ENDPOINT_URL", "")
        and getattr(settings, "AWS_S3_BUCKET_NAME", "")
        and getattr(settings, "AWS_ACCESS_KEY_ID", "")
        and getattr(settings, "AWS_SECRET_ACCESS_KEY", "")
    )


def get_storage_client():
    return boto3.client(
        "s3",
        endpoint_url=settings.AWS_ENDPOINT_URL,
        aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        region_name=settings.AWS_DEFAULT_REGION,
        config=Config(
            signature_version="s3v4",
            s3={"addressing_style": settings.AWS_S3_URL_STYLE},
        ),
    )


def list_bucket_keys(client=None) -> list[str]:
    """
    Return all object keys in the media bucket, sorted.
    """
    client = client or get_storage_client()
    keys: list[str] = []

    paginator = client.get_paginator("list_objects_v2")

    for page in paginator.paginate(Bucket=settings.AWS_S3_BUCKET_NAME):
        for item in page.get("Contents", []):
            keys.append(item["Key"])

    return sorted(keys)
