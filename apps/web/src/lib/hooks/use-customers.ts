"use client";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

/**
 * Fetch customers. If a dedicated /api/customers endpoint exists, use it.
 * Otherwise, fallback to aggregating from orders client-side.
 */
export function useCustomers(params?: Record<string, string>) {
  return useQuery({
    queryKey: ["customers", params],
    queryFn: async () => {
      try {
        return await apiClient<any>("/api/customers", { params });
      } catch {
        // No dedicated endpoint — aggregate from orders
        const ordersRes = await apiClient<any>("/api/orders", {
          params: { limit: "500" },
        });
        const orders = ordersRes?.data ?? [];
        const customerMap = new Map<string, any>();
        for (const o of orders) {
          const key = o.customerEmail || o.customerName || "Unknown";
          if (!customerMap.has(key)) {
            customerMap.set(key, {
              id: key,
              name: o.customerName || "Unknown",
              email: o.customerEmail || "",
              phone: o.customerPhone || "",
              city: o.customerCity || "",
              zone: o.customerZone || "",
              address: o.customerAddress || "",
              totalOrders: 0,
              totalSpent: 0,
              lastOrderDate: o.placedAt,
              firstOrderDate: o.placedAt,
              tags: [],
              avgOrderValue: "0",
              returnRate: "0",
              preferredPayment: "cod",
              notes: "",
            });
          }
          const c = customerMap.get(key)!;
          c.totalOrders += 1;
          c.totalSpent += parseFloat(o.totalPrice || "0");
          if (new Date(o.placedAt) > new Date(c.lastOrderDate)) {
            c.lastOrderDate = o.placedAt;
          }
          if (new Date(o.placedAt) < new Date(c.firstOrderDate)) {
            c.firstOrderDate = o.placedAt;
          }
        }
        const customers = Array.from(customerMap.values()).map((c) => ({
          ...c,
          totalSpent: c.totalSpent.toFixed(2),
          avgOrderValue:
            c.totalOrders > 0
              ? (c.totalSpent / c.totalOrders).toFixed(2)
              : "0",
          tags: c.totalOrders > 1 ? ["Repeat"] : ["New"],
        }));
        return { data: customers, total: customers.length };
      }
    },
    refetchInterval: 60_000,
  });
}
