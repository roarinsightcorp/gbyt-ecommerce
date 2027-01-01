"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Boxes,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  History,
  Loader2,
  MapPin,
  Package,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Warehouse,
  X,
} from "lucide-react";

import { apiGet, apiPost } from "@/lib/api/client";

type InventoryItem = {
  id: number;
  variant: number;
  sku: string;
  product_name: string;
  location: number;
  location_name: string;
  quantity: number;
  reserved_quantity: number;
  available_quantity: number;
  reorder_level: number;
  is_low_stock: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

type InventoryLocation = {
  id: number;
  name: string;
  code: string;
  location_type: string;
  is_active: boolean;
};

type InventoryMovement = {
  id: number;
  inventory_item: number;
  sku: string;
  movement_type:
    | "STOCK_IN"
    | "STOCK_OUT"
    | "ADJUSTMENT"
    | "RESERVATION"
    | "RELEASE";
  quantity: number;
  reference: string;
  notes: string;
  performed_by: number | null;
  created_at: string;
};

type PaginatedResponse<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

type ApiListResponse<T> = T[] | PaginatedResponse<T>;

type OperationType =
  | "receive"
  | "remove"
  | "reserve"
  | "release"
  | "adjust";

type OperationResponse = {
  inventory: InventoryItem;
  movement: InventoryMovement | null;
};

type OperationConfig = {
  title: string;
  description: string;
  quantityLabel: string;
  submitLabel: string;
  endpoint: string;
  icon: React.ReactNode;
};

const OPERATIONS: Record<OperationType, OperationConfig> = {
  receive: {
    title: "Receive stock",
    description: "Add newly received physical units to inventory.",
    quantityLabel: "Quantity to receive",
    submitLabel: "Receive stock",
    endpoint: "/inventory/receive/",
    icon: <ArrowDownToLine size={17} />,
  },
  remove: {
    title: "Remove stock",
    description: "Remove physical units. Reserved units cannot be removed.",
    quantityLabel: "Quantity to remove",
    submitLabel: "Remove stock",
    endpoint: "/inventory/remove/",
    icon: <ArrowUpFromLine size={17} />,
  },
  reserve: {
    title: "Reserve stock",
    description: "Set aside available units without reducing physical stock.",
    quantityLabel: "Quantity to reserve",
    submitLabel: "Reserve stock",
    endpoint: "/inventory/reserve/",
    icon: <ClipboardList size={17} />,
  },
  release: {
    title: "Release reservation",
    description: "Return reserved units to available stock.",
    quantityLabel: "Quantity to release",
    submitLabel: "Release reservation",
    endpoint: "/inventory/release/",
    icon: <RotateCcw size={17} />,
  },
  adjust: {
    title: "Adjust physical stock",
    description:
      "Set the exact physical quantity after a stock count. The new quantity cannot be below reserved stock.",
    quantityLabel: "New physical quantity",
    submitLabel: "Save adjustment",
    endpoint: "/inventory/adjust/",
    icon: <SlidersHorizontal size={17} />,
  },
};

const EMPTY_PAGE: PaginatedResponse<InventoryItem> = {
  count: 0,
  next: null,
  previous: null,
  results: [],
};

function normalizePage<T>(
  response: ApiListResponse<T>,
): PaginatedResponse<T> {
  if (Array.isArray(response)) {
    return {
      count: response.length,
      next: null,
      previous: null,
      results: response,
    };
  }

  return {
    count: response.count ?? 0,
    next: response.next ?? null,
    previous: response.previous ?? null,
    results: response.results ?? [],
  };
}

function formatNumber(value: number) {
  return Number(value || 0).toLocaleString();
}

function formatDate(value: string) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

function movementLabel(type: InventoryMovement["movement_type"]) {
  const labels: Record<InventoryMovement["movement_type"], string> = {
    STOCK_IN: "Stock received",
    STOCK_OUT: "Stock removed",
    ADJUSTMENT: "Stock adjustment",
    RESERVATION: "Stock reserved",
    RELEASE: "Reservation released",
  };

  return labels[type] ?? type;
}

function movementColor(type: InventoryMovement["movement_type"]) {
  switch (type) {
    case "STOCK_IN":
    case "RELEASE":
      return "text-emerald-700";
    case "STOCK_OUT":
      return "text-red-700";
    case "RESERVATION":
      return "text-amber-700";
    default:
      return "text-[#6f4aa8]";
  }
}

export default function StaffInventoryPage() {
  const [data, setData] =
    useState<PaginatedResponse<InventoryItem>>(EMPTY_PAGE);

  const [locations, setLocations] = useState<InventoryLocation[]>([]);
  const [lowStockCount, setLowStockCount] = useState(0);

  const [sku, setSku] = useState("");
  const [location, setLocation] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [appliedFilters, setAppliedFilters] = useState({
    sku: "",
    location: "",
    lowStockOnly: false,
  });

  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [locationError, setLocationError] = useState("");
  const [error, setError] = useState("");

  const [selectedItem, setSelectedItem] =
    useState<InventoryItem | null>(null);

  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [movementCount, setMovementCount] = useState(0);
  const [movementPage, setMovementPage] = useState(1);
  const [movementNext, setMovementNext] = useState<string | null>(null);
  const [movementPrevious, setMovementPrevious] = useState<string | null>(
    null,
  );
  const [movementLoading, setMovementLoading] = useState(false);
  const [movementError, setMovementError] = useState("");

  const [activeOperation, setActiveOperation] =
    useState<OperationType | null>(null);
  const [quantity, setQuantity] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [operationError, setOperationError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const load = useCallback(
    async (pageNumber = 1) => {
      try {
        setLoading(true);
        setError("");

        const params = new URLSearchParams();

        if (appliedFilters.sku) {
          params.set("sku", appliedFilters.sku);
        }

        if (appliedFilters.location) {
          params.set("location", appliedFilters.location);
        }

        if (appliedFilters.lowStockOnly) {
          params.set("low_stock", "true");
        }

        params.set("page", String(pageNumber));

        const response = await apiGet<PaginatedResponse<InventoryItem>>(
          `/inventory/items/?${params.toString()}`,
          true,
        );

        setData(normalizePage(response));
        setPage(pageNumber);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [appliedFilters],
  );

  const loadLocations = useCallback(async () => {
    try {
      setLocationError("");

      const response = await apiGet<ApiListResponse<InventoryLocation>>(
        "/inventory/locations/",
        true,
      );

      setLocations(
        normalizePage(response).results.filter((item) => item.is_active),
      );
    } catch (err) {
      setLocationError(getErrorMessage(err));
    }
  }, []);

  const loadLowStockCount = useCallback(async () => {
    try {
      const response = await apiGet<PaginatedResponse<InventoryItem>>(
        "/inventory/items/?low_stock=true",
        true,
      );

      setLowStockCount(normalizePage(response).count);
    } catch {
      // The main inventory list remains usable if this request fails.
    }
  }, []);

  const loadMovements = useCallback(
    async (itemId: number, pageNumber = 1) => {
      try {
        setMovementLoading(true);
        setMovementError("");

        const response = await apiGet<PaginatedResponse<InventoryMovement>>(
          `/inventory/movements/?inventory_item=${itemId}&page=${pageNumber}`,
          true,
        );

        const normalized = normalizePage(response);

        setMovements(normalized.results);
        setMovementCount(normalized.count);
        setMovementPage(pageNumber);
        setMovementNext(normalized.next);
        setMovementPrevious(normalized.previous);
      } catch (err) {
        setMovementError(getErrorMessage(err));
      } finally {
        setMovementLoading(false);
      }
    },
    [],
  );

  const refresh = useCallback(async () => {
    await Promise.all([
      load(page),
      loadLowStockCount(),
      selectedItem
        ? loadMovements(selectedItem.id, movementPage)
        : Promise.resolve(),
    ]);
  }, [
    load,
    loadLowStockCount,
    loadMovements,
    page,
    selectedItem,
    movementPage,
  ]);

  useEffect(() => {
    // Initial data loading is intentionally triggered when the page mounts.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    void loadLocations();
    void loadLowStockCount();
  }, [load, loadLocations, loadLowStockCount]);

  function applyFilters(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSelectedItem(null);
    setAppliedFilters({
      sku: sku.trim(),
      location,
      lowStockOnly,
    });
  }

  function clearFilters() {
    setSku("");
    setLocation("");
    setLowStockOnly(false);
    setSelectedItem(null);

    setAppliedFilters({
      sku: "",
      location: "",
      lowStockOnly: false,
    });
  }

  function selectItem(item: InventoryItem) {
    setSelectedItem(item);
    setSuccessMessage("");
    setMovementPage(1);
    void loadMovements(item.id, 1);
  }

  function openOperation(type: OperationType) {
    setActiveOperation(type);
    setQuantity("");
    setReference("");
    setNotes("");
    setOperationError("");
    setSuccessMessage("");
  }

  function closeOperation() {
    if (submitting) return;

    setActiveOperation(null);
    setOperationError("");
  }

  async function submitOperation(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedItem || !activeOperation) return;

    const numericQuantity = Number(quantity);

    if (
      !Number.isInteger(numericQuantity) ||
      numericQuantity < 0
    ) {
      setOperationError("Enter a valid whole-number quantity.");
      return;
    }

    if (activeOperation !== "adjust" && numericQuantity < 1) {
      setOperationError("Quantity must be at least 1.");
      return;
    }

    if (
      activeOperation === "remove" &&
      numericQuantity > selectedItem.available_quantity
    ) {
      setOperationError(
        `Only ${formatNumber(selectedItem.available_quantity)} units are available to remove.`,
      );
      return;
    }

    if (
      activeOperation === "reserve" &&
      numericQuantity > selectedItem.available_quantity
    ) {
      setOperationError(
        `Only ${formatNumber(selectedItem.available_quantity)} units are available to reserve.`,
      );
      return;
    }

    if (
      activeOperation === "release" &&
      numericQuantity > selectedItem.reserved_quantity
    ) {
      setOperationError(
        `Only ${formatNumber(selectedItem.reserved_quantity)} units are reserved.`,
      );
      return;
    }

    if (
      activeOperation === "adjust" &&
      numericQuantity < selectedItem.reserved_quantity
    ) {
      setOperationError(
        `New quantity cannot be below the ${formatNumber(selectedItem.reserved_quantity)} reserved units.`,
      );
      return;
    }

    const config = OPERATIONS[activeOperation];

    const confirmed = window.confirm(
      `${config.title}?\n\nProduct: ${selectedItem.product_name}\nSKU: ${selectedItem.sku}\n${
        activeOperation === "adjust"
          ? `New physical quantity: ${numericQuantity}`
          : `Quantity: ${numericQuantity}`
      }\n\nContinue with this operation?`,
    );

    if (!confirmed) return;

    try {
      setSubmitting(true);
      setOperationError("");
      setSuccessMessage("");

      const response = await apiPost<OperationResponse>(
        config.endpoint,
        {
          inventory_item: selectedItem.id,
          quantity: numericQuantity,
          reference: reference.trim(),
          notes: notes.trim(),
        },
        true,
      );

      if (response.inventory) {
        setSelectedItem(response.inventory);

        setData((current) => ({
          ...current,
          results: current.results.map((item) =>
            item.id === response.inventory.id
              ? response.inventory
              : item,
          ),
        }));
      }

      setActiveOperation(null);
      setQuantity("");
      setReference("");
      setNotes("");

      setSuccessMessage(
        response.movement
          ? `${config.title} completed successfully. Movement recorded.`
          : `${config.title} completed successfully. No movement was necessary because the quantity did not change.`,
      );

      await Promise.all([
        load(page),
        loadLowStockCount(),
        loadMovements(selectedItem.id, 1),
      ]);
    } catch (err) {
      setOperationError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  const rows = data.results;

  const availableOnPage = rows.reduce(
    (total, item) => total + Number(item.available_quantity || 0),
    0,
  );

  const reservedOnPage = rows.reduce(
    (total, item) => total + Number(item.reserved_quantity || 0),
    0,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#6f4aa8]">
            <Warehouse size={14} />
            Staff operations
          </div>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#241b35] sm:text-3xl">
            Inventory
          </h1>

          <p className="mt-1 text-sm text-[#241b35]/45">
            Monitor stock levels, manage reservations and record stock
            movements.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refresh()}
          disabled={loading || submitting}
          className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-[#e6dff7] bg-[#f1e9fc] px-4 py-2.5 text-sm font-medium text-[#241b35]/75 transition hover:bg-[#f1e9fc] disabled:opacity-50"
        >
          <RefreshCw
            size={15}
            className={loading ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-400/20 bg-red-400/[0.07] px-4 py-3 text-sm text-red-700">
          <AlertTriangle size={17} className="mt-0.5 shrink-0" />
          <div className="flex-1">{error}</div>
          <button
            type="button"
            onClick={() => void load(page)}
            className="font-semibold underline underline-offset-4"
          >
            Retry
          </button>
        </div>
      )}

      {successMessage && (
        <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.07] px-4 py-3 text-sm text-emerald-700">
          {successMessage}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Inventory records"
          value={formatNumber(data.count)}
          detail="Matching records"
          icon={<Boxes size={19} />}
        />

        <StatCard
          label="Low-stock records"
          value={formatNumber(lowStockCount)}
          detail="Across active inventory"
          icon={<AlertTriangle size={19} />}
          warning={lowStockCount > 0}
        />

        <StatCard
          label="Available units"
          value={formatNumber(availableOnPage)}
          detail="Current page only"
          icon={<Package size={19} />}
        />

        <StatCard
          label="Reserved units"
          value={formatNumber(reservedOnPage)}
          detail="Current page only"
          icon={<ClipboardList size={19} />}
        />
      </div>

      <section className="rounded-2xl border border-[#e6dff7] bg-[#f1e9fc] p-4 sm:p-5">
        <div className="mb-4">
          <h2 className="font-semibold text-[#241b35]">Find inventory</h2>
          <p className="mt-1 text-xs text-[#241b35]/40">
            SKU filtering uses an exact match. Location and low-stock
            filters are applied by the server.
          </p>
        </div>

        <form
          onSubmit={applyFilters}
          className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(190px,0.65fr)_auto_auto]"
        >
          <div className="relative">
            <Search
              size={17}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#241b35]/30"
            />
            <input
              value={sku}
              onChange={(event) => setSku(event.target.value)}
              placeholder="Enter exact SKU..."
              aria-label="Exact SKU"
              className="w-full rounded-xl border border-[#e6dff7] bg-black/20 py-3 pl-10 pr-3 text-sm text-[#241b35] outline-none transition placeholder:text-[#241b35]/25 focus:border-[#6f4aa8]/50"
            />
          </div>

          <div className="relative">
            <MapPin
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#241b35]/30"
            />
            <select
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              aria-label="Filter by location"
              className="w-full appearance-none rounded-xl border border-[#e6dff7] bg-[#ffffff] py-3 pl-9 pr-3 text-sm text-[#241b35] outline-none focus:border-[#6f4aa8]/50"
            >
              <option value="">All locations</option>
              {locations.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                  {item.code ? ` (${item.code})` : ""}
                </option>
              ))}
            </select>
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#e6dff7] px-3 py-3 text-sm text-[#241b35]/65">
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(event) => setLowStockOnly(event.target.checked)}
              className="accent-[#8e6bc8]"
            />
            Low stock only
          </label>

          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-[#a584dd] px-5 py-3 text-sm font-semibold text-[#241b35] transition hover:bg-[#8e6bc8] disabled:opacity-50"
          >
            Apply filters
          </button>
        </form>

        {locationError && (
          <p className="mt-3 text-xs text-amber-700">
            Locations could not be loaded: {locationError}
          </p>
        )}

        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={clearFilters}
            className="text-xs font-medium text-[#241b35]/40 transition hover:text-[#6f4aa8]"
          >
            Clear filters
          </button>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#e6dff7] bg-[#f1e9fc]">
        <div className="flex flex-col justify-between gap-2 border-b border-[#e6dff7] px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-[#241b35]">Stock ledger</h2>
            <p className="mt-1 text-xs text-[#241b35]/40">
              {formatNumber(data.count)} matching inventory records
            </p>
          </div>

          <span className="text-xs text-[#241b35]/35">
            {rows.length
              ? `Showing ${rows.length} on this page`
              : ""}
          </span>
        </div>

        {loading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4, 5].map((value) => (
              <div
                key={value}
                className="h-[68px] animate-pulse rounded-xl bg-[#f1e9fc]"
              />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Boxes size={28} className="mx-auto text-[#241b35]/20" />

            <h3 className="mt-4 font-semibold text-[#241b35]">
              No inventory records found
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm text-[#241b35]/40">
              There are no records matching these filters. Try another
              SKU, location or stock filter.
            </p>

            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 text-sm font-semibold text-[#6f4aa8] hover:text-[#241b35]"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            <div className="hidden grid-cols-[minmax(0,2fr)_0.8fr_0.8fr_0.8fr_0.8fr] gap-4 border-b border-[#e6dff7] px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-[#241b35]/35 lg:grid">
              <span>Product / SKU</span>
              <span>On hand</span>
              <span>Reserved</span>
              <span>Available</span>
              <span>Status</span>
            </div>

            <div className="divide-y divide-[#ece5f8]">
              {rows.map((item) => {
                const selected = selectedItem?.id === item.id;

                return (
                  <div key={item.id}>
                    <button
                      type="button"
                      onClick={() =>
                        selected
                          ? setSelectedItem(null)
                          : selectItem(item)
                      }
                      className={`grid w-full gap-4 px-5 py-4 text-left transition hover:bg-[#f1e9fc] lg:grid-cols-[minmax(0,2fr)_0.8fr_0.8fr_0.8fr_0.8fr] lg:items-center ${
                        selected ? "bg-[#6f4aa8]/[0.045]" : ""
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-[#241b35]">
                          {item.product_name || "Unnamed product"}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#241b35]/40">
                          <span>
                            {item.sku || `Variant #${item.variant}`}
                          </span>

                          <span className="text-[#241b35]/20">·</span>

                          <span className="inline-flex items-center gap-1">
                            <MapPin size={11} />
                            {item.location_name || "Unknown location"}
                          </span>
                        </div>
                      </div>

                      <QuantityCell
                        label="On hand"
                        value={item.quantity}
                      />

                      <QuantityCell
                        label="Reserved"
                        value={item.reserved_quantity}
                      />

                      <QuantityCell
                        label="Available"
                        value={item.available_quantity}
                        highlight={item.is_low_stock}
                      />

                      <div className="flex items-center justify-between gap-3 lg:block">
                        <span className="text-xs text-[#241b35]/35 lg:hidden">
                          Stock status
                        </span>

                        {item.is_low_stock ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/20 bg-amber-400/[0.08] px-2.5 py-1 text-xs font-medium text-amber-700">
                            <AlertTriangle size={12} />
                            Low stock
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/15 bg-emerald-400/[0.07] px-2.5 py-1 text-xs font-medium text-emerald-700">
                            <span className="size-1.5 rounded-full bg-emerald-400" />
                            In stock
                          </span>
                        )}

                        <div className="mt-1 text-[11px] text-[#241b35]/30">
                          Reorder at {formatNumber(item.reorder_level)}
                        </div>
                      </div>
                    </button>

                    {selected && (
                      <div className="border-t border-[#6f4aa8]/10 bg-black/20 p-5">
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                          <div>
                            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#6f4aa8]">
                              <Package size={14} />
                              Selected inventory record
                            </div>

                            <h3 className="mt-2 text-lg font-semibold text-[#241b35]">
                              {item.product_name}
                            </h3>

                            <p className="mt-1 text-xs text-[#241b35]/40">
                              SKU: {item.sku} · {item.location_name}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => setSelectedItem(null)}
                            className="self-start rounded-lg p-2 text-[#241b35]/40 transition hover:bg-[#f1e9fc] hover:text-[#241b35]"
                            aria-label="Close inventory details"
                          >
                            <X size={17} />
                          </button>
                        </div>

                        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                          <MiniMetric
                            label="Physical quantity"
                            value={item.quantity}
                          />
                          <MiniMetric
                            label="Reserved"
                            value={item.reserved_quantity}
                          />
                          <MiniMetric
                            label="Available"
                            value={item.available_quantity}
                          />
                          <MiniMetric
                            label="Reorder level"
                            value={item.reorder_level}
                          />
                        </div>

                        <div className="mt-5">
                          <h4 className="text-sm font-semibold text-[#241b35]">
                            Stock operations
                          </h4>

                          <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
                            {(Object.keys(OPERATIONS) as OperationType[]).map(
                              (type) => (
                                <button
                                  key={type}
                                  type="button"
                                  onClick={() => openOperation(type)}
                                  className="flex items-center justify-center gap-2 rounded-xl border border-[#e6dff7] bg-[#f1e9fc] px-3 py-3 text-sm font-medium text-[#241b35]/75 transition hover:border-[#6f4aa8]/30 hover:bg-[#6f4aa8]/[0.05] hover:text-[#241b35]"
                                >
                                  {OPERATIONS[type].icon}
                                  {OPERATIONS[type].title}
                                </button>
                              ),
                            )}
                          </div>
                        </div>

                        <div className="mt-6 overflow-hidden rounded-xl border border-[#e6dff7]">
                          <div className="flex flex-col justify-between gap-2 border-b border-[#e6dff7] px-4 py-4 sm:flex-row sm:items-center">
                            <div className="flex items-center gap-2">
                              <History
                                size={17}
                                className="text-[#6f4aa8]"
                              />

                              <div>
                                <h4 className="text-sm font-semibold text-[#241b35]">
                                  Movement history
                                </h4>
                                <p className="mt-1 text-xs text-[#241b35]/40">
                                  {formatNumber(movementCount)} recorded
                                  movements
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                void loadMovements(item.id, movementPage)
                              }
                              disabled={movementLoading}
                              className="inline-flex items-center gap-2 self-start text-xs text-[#241b35]/50 hover:text-[#241b35] disabled:opacity-40"
                            >
                              <RefreshCw
                                size={13}
                                className={
                                  movementLoading ? "animate-spin" : ""
                                }
                              />
                              Refresh history
                            </button>
                          </div>

                          {movementError && (
                            <div className="px-4 py-3 text-sm text-red-700">
                              {movementError}
                            </div>
                          )}

                          {movementLoading ? (
                            <div className="space-y-3 p-4">
                              {[1, 2, 3].map((value) => (
                                <div
                                  key={value}
                                  className="h-14 animate-pulse rounded-lg bg-[#f1e9fc]"
                                />
                              ))}
                            </div>
                          ) : movements.length === 0 ? (
                            <div className="px-5 py-10 text-center">
                              <History
                                size={25}
                                className="mx-auto text-[#241b35]/20"
                              />
                              <p className="mt-3 text-sm font-medium text-[#241b35]">
                                No movements recorded
                              </p>
                              <p className="mt-1 text-xs text-[#241b35]/40">
                                Stock operations will appear here.
                              </p>
                            </div>
                          ) : (
                            <div className="divide-y divide-[#ece5f8]">
                              {movements.map((movement) => (
                                <div
                                  key={movement.id}
                                  className="grid gap-2 px-4 py-4 sm:grid-cols-[minmax(0,1.2fr)_0.6fr_minmax(0,1.5fr)] sm:items-center"
                                >
                                  <div>
                                    <div
                                      className={`text-sm font-semibold ${movementColor(movement.movement_type)}`}
                                    >
                                      {movementLabel(movement.movement_type)}
                                    </div>

                                    <div className="mt-1 text-xs text-[#241b35]/35">
                                      {formatDate(movement.created_at)}
                                    </div>
                                  </div>

                                  <div className="text-sm font-semibold tabular-nums text-[#241b35]">
                                    {movement.quantity > 0 ? "+" : ""}
                                    {formatNumber(movement.quantity)}
                                    <span className="ml-1 text-xs font-normal text-[#241b35]/35">
                                      units
                                    </span>
                                  </div>

                                  <div className="min-w-0">
                                    {movement.reference && (
                                      <div className="truncate text-xs text-[#241b35]/65">
                                        Ref: {movement.reference}
                                      </div>
                                    )}

                                    {movement.notes && (
                                      <div className="mt-1 break-words text-xs text-[#241b35]/40">
                                        {movement.notes}
                                      </div>
                                    )}

                                    {!movement.reference &&
                                      !movement.notes && (
                                        <span className="text-xs text-[#241b35]/25">
                                          No additional details
                                        </span>
                                      )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {movementCount > 0 && (
                            <div className="flex flex-col justify-between gap-3 border-t border-[#e6dff7] px-4 py-3 sm:flex-row sm:items-center">
                              <p className="text-xs text-[#241b35]/40">
                                Page {movementPage} ·{" "}
                                {formatNumber(movementCount)} movements
                              </p>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={!movementPrevious || movementLoading}
                                  onClick={() =>
                                    void loadMovements(item.id, movementPage - 1)
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#e6dff7] px-3 py-2 text-xs text-[#241b35]/70 hover:bg-[#f1e9fc] disabled:opacity-30"
                                >
                                  <ChevronLeft size={14} />
                                  Previous
                                </button>

                                <button
                                  type="button"
                                  disabled={!movementNext || movementLoading}
                                  onClick={() =>
                                    void loadMovements(item.id, movementPage + 1)
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#e6dff7] px-3 py-2 text-xs text-[#241b35]/70 hover:bg-[#f1e9fc] disabled:opacity-30"
                                >
                                  Next
                                  <ChevronRight size={14} />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        <p className="mt-3 text-xs text-[#241b35]/30">
                          Last updated: {formatDate(item.updated_at)}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col justify-between gap-3 border-t border-[#e6dff7] px-5 py-4 sm:flex-row sm:items-center">
              <p className="text-xs text-[#241b35]/40">
                Page {page} · {formatNumber(data.count)} total records
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!data.previous || loading}
                  onClick={() => void load(page - 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#e6dff7] px-3 py-2 text-xs font-medium text-[#241b35]/70 transition hover:bg-[#f1e9fc] disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ChevronLeft size={14} />
                  Previous
                </button>

                <button
                  type="button"
                  disabled={!data.next || loading}
                  onClick={() => void load(page + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#e6dff7] px-3 py-2 text-xs font-medium text-[#241b35]/70 transition hover:bg-[#f1e9fc] disabled:cursor-not-allowed disabled:opacity-30"
                >
                  Next
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <div className="flex items-start gap-2 text-xs leading-relaxed text-[#241b35]/35">
        <AlertTriangle size={14} className="mt-0.5 shrink-0" />
        <p>
          Available stock is physical quantity minus reserved quantity.
          Summary figures for available and reserved units represent the
          currently displayed page, not the entire inventory.
        </p>
      </div>

      {activeOperation && selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeOperation();
          }}
        >
          <div className="my-auto w-full max-w-lg rounded-2xl border border-[#e6dff7] bg-[#ffffff] p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-[#6f4aa8]">
                  {OPERATIONS[activeOperation].icon}
                  <span className="text-xs font-semibold uppercase tracking-wider">
                    Inventory operation
                  </span>
                </div>

                <h2 className="mt-2 text-xl font-bold text-[#241b35]">
                  {OPERATIONS[activeOperation].title}
                </h2>

                <p className="mt-2 text-sm leading-relaxed text-[#241b35]/45">
                  {OPERATIONS[activeOperation].description}
                </p>
              </div>

              <button
                type="button"
                onClick={closeOperation}
                disabled={submitting}
                aria-label="Close operation dialog"
                className="rounded-lg p-2 text-[#241b35]/45 hover:bg-[#f1e9fc] hover:text-[#241b35] disabled:opacity-30"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-5 rounded-xl border border-[#e6dff7] bg-[#f1e9fc] p-3">
              <div className="text-sm font-medium text-[#241b35]">
                {selectedItem.product_name}
              </div>

              <div className="mt-1 text-xs text-[#241b35]/40">
                {selectedItem.sku} · {selectedItem.location_name}
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <div className="text-[#241b35]/35">On hand</div>
                  <div className="mt-1 font-semibold text-[#241b35]">
                    {formatNumber(selectedItem.quantity)}
                  </div>
                </div>

                <div>
                  <div className="text-[#241b35]/35">Reserved</div>
                  <div className="mt-1 font-semibold text-[#241b35]">
                    {formatNumber(selectedItem.reserved_quantity)}
                  </div>
                </div>

                <div>
                  <div className="text-[#241b35]/35">Available</div>
                  <div className="mt-1 font-semibold text-[#241b35]">
                    {formatNumber(selectedItem.available_quantity)}
                  </div>
                </div>
              </div>
            </div>

            <form onSubmit={submitOperation} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="staff-stock-quantity"
                  className="mb-2 block text-sm font-medium text-[#241b35]/75"
                >
                  {OPERATIONS[activeOperation].quantityLabel}
                </label>

                <input
                  id="staff-stock-quantity"
                  type="number"
                  min={activeOperation === "adjust" ? 0 : 1}
                  step="1"
                  required
                  autoFocus
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  placeholder="Enter a whole number"
                  className="w-full rounded-xl border border-[#e6dff7] bg-black/25 px-4 py-3 text-sm text-[#241b35] outline-none transition placeholder:text-[#241b35]/25 focus:border-[#6f4aa8]/50"
                />

                {activeOperation === "adjust" && (
                  <p className="mt-2 text-xs text-amber-700/80">
                    Enter the final physical quantity, not the difference.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="staff-stock-reference"
                  className="mb-2 block text-sm font-medium text-[#241b35]/75"
                >
                  Reference{" "}
                  <span className="text-[#241b35]/30">(optional)</span>
                </label>

                <input
                  id="staff-stock-reference"
                  value={reference}
                  onChange={(event) => setReference(event.target.value)}
                  maxLength={150}
                  placeholder="e.g. PO-2026-001"
                  className="w-full rounded-xl border border-[#e6dff7] bg-black/25 px-4 py-3 text-sm text-[#241b35] outline-none transition placeholder:text-[#241b35]/25 focus:border-[#6f4aa8]/50"
                />
              </div>

              <div>
                <label
                  htmlFor="staff-stock-notes"
                  className="mb-2 block text-sm font-medium text-[#241b35]/75"
                >
                  Notes{" "}
                  <span className="text-[#241b35]/30">(optional)</span>
                </label>

                <textarea
                  id="staff-stock-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={3}
                  placeholder="Add an explanation for this operation..."
                  className="w-full resize-y rounded-xl border border-[#e6dff7] bg-black/25 px-4 py-3 text-sm text-[#241b35] outline-none transition placeholder:text-[#241b35]/25 focus:border-[#6f4aa8]/50"
                />
              </div>

              {operationError && (
                <div className="rounded-xl border border-red-400/20 bg-red-400/[0.07] px-3 py-3 text-sm text-red-700">
                  {operationError}
                </div>
              )}

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeOperation}
                  disabled={submitting}
                  className="rounded-xl border border-[#e6dff7] px-4 py-3 text-sm font-medium text-[#241b35]/65 transition hover:bg-[#f1e9fc] disabled:opacity-40"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={submitting || quantity === ""}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#a584dd] px-5 py-3 text-sm font-semibold text-[#241b35] transition hover:bg-[#8e6bc8] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      Processing...
                    </>
                  ) : (
                    OPERATIONS[activeOperation].submitLabel
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  detail,
  icon,
  warning = false,
}: {
  label: string;
  value: string;
  detail: string;
  icon: React.ReactNode;
  warning?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-[#e6dff7] bg-[#f1e9fc] p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-[#241b35]/45">{label}</span>

        <span
          className={`flex size-9 items-center justify-center rounded-xl border ${
            warning
              ? "border-amber-400/20 bg-amber-400/[0.08] text-amber-700"
              : "border-[#6f4aa8]/15 bg-[#6f4aa8]/[0.07] text-[#6f4aa8]"
          }`}
        >
          {icon}
        </span>
      </div>

      <div className="mt-3 text-2xl font-bold tracking-tight text-[#241b35]">
        {value}
      </div>

      <p className="mt-1 text-xs text-[#241b35]/35">{detail}</p>
    </div>
  );
}

function QuantityCell({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <div className="flex items-center justify-between lg:block">
      <span className="text-xs text-[#241b35]/35 lg:hidden">{label}</span>

      <div
        className={`text-sm font-semibold tabular-nums ${
          highlight ? "text-amber-700" : "text-[#241b35]/80"
        }`}
      >
        {formatNumber(value)}
      </div>
    </div>
  );
}

function MiniMetric({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-xl border border-[#e6dff7] bg-[#f1e9fc] p-3">
      <div className="text-xs text-[#241b35]/40">{label}</div>
      <div className="mt-2 text-xl font-bold tabular-nums text-[#241b35]">
        {formatNumber(value)}
      </div>
    </div>
  );
}
