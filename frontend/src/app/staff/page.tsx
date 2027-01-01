"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  MapPin,
  Package,
  RefreshCw,
} from "lucide-react";
import { useAuthContext } from "@/providers/auth-provider";
import { apiGet } from "@/lib/api/client";

type InventoryItem = {
  id: number;
  sku: string;
  product_name: string;
  location_name: string;
  quantity: number;
  reserved_quantity: number;
  available_quantity: number;
  reorder_level: number;
  is_low_stock: boolean;
};

type InventoryLocation = {
  id: number;
  name: string;
  code: string;
  is_active: boolean;
};

type PaginatedResponse<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

type ApiListResponse<T> = T[] | PaginatedResponse<T>;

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

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

export default function StaffPage() {
  const { user } = useAuthContext();

  const [inventoryCount, setInventoryCount] = useState(0);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [lowStockItems, setLowStockItems] = useState<InventoryItem[]>([]);
  const [locationCount, setLocationCount] = useState(0);

  const [loading, setLoading] = useState(true);
  const [inventoryError, setInventoryError] = useState("");
  const [lowStockError, setLowStockError] = useState("");
  const [locationError, setLocationError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setInventoryError("");
    setLowStockError("");
    setLocationError("");

    const [inventoryResult, lowStockResult, locationsResult] =
      await Promise.allSettled([
        apiGet<ApiListResponse<InventoryItem>>(
          "/inventory/items/",
          true,
        ),
        apiGet<ApiListResponse<InventoryItem>>(
          "/inventory/items/?low_stock=true",
          true,
        ),
        apiGet<ApiListResponse<InventoryLocation>>(
          "/inventory/locations/",
          true,
        ),
      ]);

    if (inventoryResult.status === "fulfilled") {
      const inventory = normalizePage(inventoryResult.value);
      setInventoryCount(inventory.count);
    } else {
      setInventoryError(getErrorMessage(inventoryResult.reason));
    }

    if (lowStockResult.status === "fulfilled") {
      const lowStock = normalizePage(lowStockResult.value);
      setLowStockCount(lowStock.count);
      setLowStockItems(lowStock.results.slice(0, 6));
    } else {
      setLowStockError(getErrorMessage(lowStockResult.reason));
    }

    if (locationsResult.status === "fulfilled") {
      const locations = normalizePage(locationsResult.value);
      setLocationCount(
        locations.results.filter((location) => location.is_active).length,
      );
    } else {
      setLocationError(getErrorMessage(locationsResult.reason));
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    // Load the dashboard when the staff page mounts.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadDashboard();
  }, [loadDashboard]);

  const firstName = user?.first_name || "Staff";
  const jobTitle = user?.staff_profile?.job_title;

  return (
    <div className="space-y-7">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#6f4aa8]">
            <Boxes size={15} />
            Staff workspace
          </div>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#241b35] sm:text-3xl">
            Welcome, {firstName}
          </h1>

          <p className="mt-1 text-sm text-[#241b35]/45">
            Your operational overview and inventory status.
          </p>

          {jobTitle && (
            <p className="mt-2 text-xs text-[#241b35]/35">{jobTitle}</p>
          )}
        </div>

        <button
          type="button"
          onClick={() => void loadDashboard()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-[#e6dff7] bg-[#f1e9fc] px-4 py-2.5 text-sm font-medium text-[#241b35]/75 transition hover:border-[#6f4aa8]/30 hover:bg-[#f1e9fc] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw
            size={15}
            className={loading ? "animate-spin" : ""}
          />
          Refresh dashboard
        </button>
      </header>

      <section>
        <div className="mb-4">
          <h2 className="font-semibold text-[#241b35]">Inventory overview</h2>
          <p className="mt-1 text-xs text-[#241b35]/40">
            Live figures from your authorised inventory workspace.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard
            label="Inventory records"
            value={loading ? "—" : formatNumber(inventoryCount)}
            detail="Active inventory records"
            icon={<Package size={19} />}
          />

          <StatCard
            label="Low-stock records"
            value={loading ? "—" : formatNumber(lowStockCount)}
            detail="Records at or below reorder level"
            icon={<AlertTriangle size={19} />}
            warning={lowStockCount > 0}
          />

          <StatCard
            label="Active locations"
            value={loading ? "—" : formatNumber(locationCount)}
            detail="Active warehouses and stores"
            icon={<MapPin size={19} />}
          />
        </div>

        {(inventoryError || lowStockError || locationError) && (
          <div className="mt-4 space-y-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-4 text-sm text-amber-700">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle size={16} />
              Some dashboard information could not be loaded.
            </div>

            {inventoryError && (
              <p>Inventory records: {inventoryError}</p>
            )}
            {lowStockError && (
              <p>Low-stock records: {lowStockError}</p>
            )}
            {locationError && (
              <p>Locations: {locationError}</p>
            )}

            <button
              type="button"
              onClick={() => void loadDashboard()}
              className="mt-1 font-semibold underline underline-offset-4"
            >
              Try again
            </button>
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#e6dff7] bg-[#f1e9fc]">
        <div className="flex flex-col justify-between gap-2 border-b border-[#e6dff7] px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <AlertTriangle
                size={17}
                className="text-amber-700"
              />
              <h2 className="font-semibold text-[#241b35]">
                Stock requiring attention
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#241b35]/40">
              Items whose available quantity has reached their reorder level.
            </p>
          </div>

          <span className="text-xs font-medium text-[#241b35]/40">
            {formatNumber(lowStockCount)} matching records
          </span>
        </div>

        {loading ? (
          <div className="px-5 py-12 text-center text-sm text-[#241b35]/40">
            Loading inventory information...
          </div>
        ) : lowStockError ? (
          <div className="px-5 py-10 text-center text-sm text-red-700">
            Low-stock information is currently unavailable.
          </div>
        ) : lowStockItems.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <CheckCircle2
              size={28}
              className="mx-auto text-emerald-600"
            />
            <h3 className="mt-3 font-semibold text-[#241b35]">
              No low-stock records
            </h3>
            <p className="mt-1 text-sm text-[#241b35]/40">
              There are currently no inventory records at or below their
              reorder levels.
            </p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-[#ece5f8]">
              {lowStockItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#241b35]">
                      {item.product_name}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#241b35]/40">
                      <span>SKU: {item.sku}</span>
                      <span>{item.location_name}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-6 sm:shrink-0">
                    <QuantityValue
                      label="Available"
                      value={item.available_quantity}
                      warning
                    />
                    <QuantityValue
                      label="Reorder level"
                      value={item.reorder_level}
                    />
                  </div>
                </div>
              ))}
            </div>

            {lowStockCount > lowStockItems.length && (
              <div className="border-t border-[#e6dff7] px-5 py-3 text-xs text-[#241b35]/40">
                Showing {lowStockItems.length} of{" "}
                {formatNumber(lowStockCount)} low-stock records.
              </div>
            )}
          </>
        )}
      </section>

      <section className="rounded-2xl border border-[#6f4aa8]/10 bg-[#6f4aa8]/[0.035] p-5">
        <div className="flex items-start gap-3">
          <Boxes
            size={20}
            className="mt-0.5 shrink-0 text-[#6f4aa8]"
          />
          <div>
            <h2 className="font-semibold text-[#241b35]">
              Staff operations
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[#241b35]/45">
              Your workspace provides access to operational tools according
              to your staff permissions. Inventory management is available
              through the existing staff-authorised inventory API.
            </p>
          </div>
        </div>
      </section>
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

function QuantityValue({
  label,
  value,
  warning = false,
}: {
  label: string;
  value: number;
  warning?: boolean;
}) {
  return (
    <div className="text-right">
      <p className="text-xs text-[#241b35]/35">{label}</p>
      <p
        className={`mt-1 text-sm font-semibold tabular-nums ${
          warning ? "text-amber-700" : "text-[#241b35]/80"
        }`}
      >
        {formatNumber(value)}
      </p>
    </div>
  );
}
