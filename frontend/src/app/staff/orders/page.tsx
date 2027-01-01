
"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  RefreshCw,
  Search,
} from "lucide-react";
import { apiGet } from "@/lib/api/client";

type StaffOrder = {
  id: number;
  order_number: string;
  customer: {
    id: number;
    email: string;
    first_name: string;
    last_name: string;
  };
  status: string;
  payment_status: string;
  currency: string;
  total_amount: string;
  created_at: string;
};

type PaginatedResponse<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

const ORDER_STATUSES = [
  { value: "", label: "All order statuses" },
  { value: "PENDING_PAYMENT", label: "Pending payment" },
  { value: "PAID", label: "Paid" },
  { value: "PROCESSING", label: "Processing" },
  { value: "SHIPPED", label: "Shipped" },
  { value: "DELIVERED", label: "Delivered" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "REFUNDED", label: "Refunded" },
];

const PAYMENT_STATUSES = [
  { value: "", label: "All payment statuses" },
  { value: "PENDING", label: "Pending" },
  { value: "PAID", label: "Paid" },
  { value: "FAILED", label: "Failed" },
  { value: "REFUNDED", label: "Refunded" },
];

function formatCurrency(amount: string, currency: string) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number(amount));
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function statusClass(value: string) {
  switch (value) {
    case "DELIVERED":
    case "PAID":
      return "border-emerald-400/20 bg-emerald-400/10 text-emerald-700";
    case "SHIPPED":
    case "PROCESSING":
      return "border-violet-500/20 bg-violet-500/10 text-violet-700";
    case "PENDING":
    case "PENDING_PAYMENT":
      return "border-amber-400/20 bg-amber-400/10 text-amber-700";
    case "FAILED":
    case "CANCELLED":
    case "REFUNDED":
      return "border-red-400/20 bg-red-400/10 text-red-700";
    default:
      return "border-[#e6dff7] bg-[#f1e9fc] text-[#241b35]/50";
  }
}

export default function StaffOrdersPage() {
  const [data, setData] = useState<PaginatedResponse<StaffOrder>>({
    count: 0,
    next: null,
    previous: null,
    results: [],
  });

  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [orderStatus, setOrderStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOrders = useCallback(async () => {
    try {
        const params = new URLSearchParams();

        if (search) params.set("search", search);
        if (orderStatus) params.set("status", orderStatus);
        if (paymentStatus) {
        params.set("payment_status", paymentStatus);
        }

        params.set("page", String(page));

        const response = await apiGet<
        PaginatedResponse<StaffOrder>
        >(`/staff/orders/?${params.toString()}`, true);

        setData(response);
        setError("");
    } catch {
        setError(
        "We couldn't load orders. Please check your connection and try again."
        );
    } finally {
        setLoading(false);
    }
    }, [search, orderStatus, paymentStatus, page]);
  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  function handleOrderStatus(value: string) {
    setOrderStatus(value);
    setPage(1);
  }

  function handlePaymentStatus(value: string) {
    setPaymentStatus(value);
    setPage(1);
  }

  const orders = data.results;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-violet-500/20 bg-violet-500/10 p-2.5">
              <ClipboardList className="text-violet-700" size={21} />
            </div>

            <div>
              <h1 className="text-2xl font-bold">Orders</h1>
              <p className="mt-1 text-sm text-[#241b35]/40">
                Review customer orders and manage fulfilment.
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadOrders()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-[#e6dff7] px-4 py-2.5 text-sm transition hover:bg-[#f1e9fc] disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      <div className="rounded-2xl border border-[#e6dff7] bg-[#f1e9fc] p-4">
        <form
          onSubmit={handleSearch}
          className="flex flex-col gap-3"
        >
          <div className="relative">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#241b35]/30"
            />

            <input
              value={searchInput}
              onChange={(event) =>
                setSearchInput(event.target.value)
              }
              placeholder="Search order number or customer..."
              className="w-full rounded-xl border border-[#e6dff7] bg-black/20 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-violet-500/40"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_1fr_auto]">
            <select
              value={orderStatus}
              onChange={(event) =>
                handleOrderStatus(event.target.value)
              }
              className="rounded-xl border border-[#e6dff7] bg-[#ffffff] px-3 py-3 text-sm outline-none"
            >
              {ORDER_STATUSES.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>
              ))}
            </select>

            <select
              value={paymentStatus}
              onChange={(event) =>
                handlePaymentStatus(event.target.value)
              }
              className="rounded-xl border border-[#e6dff7] bg-[#ffffff] px-3 py-3 text-sm outline-none"
            >
              {PAYMENT_STATUSES.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>
              ))}
            </select>

            <button
              type="submit"
              className="rounded-xl bg-[#a584dd] px-5 py-3 text-sm font-semibold transition hover:bg-[#8e6bc8]"
            >
              Search orders
            </button>
          </div>
        </form>
      </div>

      {error && (
        <div className="rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-[#e6dff7] bg-[#f1e9fc]">
        <div className="flex items-center justify-between border-b border-[#e6dff7] px-5 py-4">
          <div>
            <h2 className="font-semibold">Customer orders</h2>
            <p className="mt-1 text-xs text-[#241b35]/35">
              {data.count} total orders
            </p>
          </div>

          <span className="rounded-lg border border-[#e6dff7] bg-[#f1e9fc] px-3 py-1.5 text-xs text-[#241b35]/50">
            Page {page}
          </span>
        </div>

        {loading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="h-20 animate-pulse rounded-xl bg-[#f1e9fc]"
              />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <ClipboardList
              className="mx-auto text-[#241b35]/20"
              size={38}
            />

            <h3 className="mt-4 font-semibold">
              No orders found
            </h3>

            <p className="mt-2 text-sm text-[#241b35]/40">
              Try changing your search or filter criteria.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#ece5f8]">
            {orders.map((order) => {
              const customerName = [
                order.customer.first_name,
                order.customer.last_name,
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <Link
                  key={order.id}
                  href={`/staff/orders/${encodeURIComponent(order.order_number)}`}
                  className="flex flex-col gap-3 px-5 py-4 transition hover:bg-[#f1e9fc] sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">
                      {order.order_number}
                    </div>

                    <div className="mt-1 truncate text-sm text-[#241b35]/45">
                      {customerName || order.customer.email}
                    </div>

                    <div className="mt-1 truncate text-xs text-[#241b35]/30">
                      {order.customer.email}
                    </div>

                    <div className="mt-1 text-xs text-[#241b35]/30">
                      {formatDate(order.created_at)}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <span
                      className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-wide ${statusClass(order.status)}`}
                    >
                      {order.status.replaceAll("_", " ")}
                    </span>

                    <span
                      className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-wide ${statusClass(order.payment_status)}`}
                    >
                      {order.payment_status}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:min-w-36 sm:justify-end">
                    <span className="text-sm font-semibold">
                      {formatCurrency(
                        order.total_amount,
                        order.currency
                      )}
                    </span>

                    <ChevronRight
                      size={18}
                      className="text-[#241b35]/25"
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-[#e6dff7] px-5 py-4">
          <button
            type="button"
            onClick={() => setPage((current) => current - 1)}
            disabled={!data.previous || loading}
            className="inline-flex items-center gap-2 rounded-xl border border-[#e6dff7] px-3 py-2 text-sm transition hover:bg-[#f1e9fc] disabled:cursor-not-allowed disabled:opacity-30"
          >
            <ChevronLeft size={16} />
            Previous
          </button>

          <span className="text-xs text-[#241b35]/35">
            {orders.length} orders on this page
          </span>

          <button
            type="button"
            onClick={() => setPage((current) => current + 1)}
            disabled={!data.next || loading}
            className="inline-flex items-center gap-2 rounded-xl border border-[#e6dff7] px-3 py-2 text-sm transition hover:bg-[#f1e9fc] disabled:cursor-not-allowed disabled:opacity-30"
          >
            Next
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
