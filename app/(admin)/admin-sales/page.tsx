import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import AdminSalesClient from "./client-wrapper";

type SearchParams = {
  query?: string | string[];
};

// Define the raw type from Supabase (Flexible to handle Array or Object)
interface RawSale {
  id: string;
  receipt_number: string;
  total_amount: number;
  discount: number;
  final_amount: number;
  payment_type: string;
  created_at: string;
  is_admin_sale: boolean;
  is_credit_sale: boolean;
  credit_customer_name: string;
  credit_paid: boolean;
  credit_amount_paid: number;
  // Supabase might return an object OR an array depending on query
  customer: { name: string } | Array<{ name: string }> | null;
  store: { name: string } | Array<{ name: string }> | null;
  items: Array<{
    quantity: number;
    unit_price: number;
    product: { name: string } | Array<{ name: string }> | null;
  }> | null;
}

// Define the expected type for the Client Component
interface Sale {
  id: string;
  receipt_number: string;
  total_amount: number;
  discount: number;
  final_amount: number;
  payment_type: string;
  created_at: string;
  is_admin_sale: boolean;
  is_credit_sale: boolean;
  credit_customer_name: string;
  credit_paid: boolean;
  credit_amount_paid: number;
  customer: { name: string } | null;
  store: { name: string } | null;
  items: Array<{
    quantity: number;
    unit_price: number;
    product: { name: string };
  }> | null;
}

export default async function AdminSalesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const supabase = await createClient();

  /* ================= AUTH CHECK ================= */
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  /* ================= ADMIN CHECK ================= */
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profileError || profile?.role !== "admin") {
    redirect("/");
  }

  /* ================= SEARCH PARAMS ================= */
  const params = await searchParams;
  let searchQuery = "";
  const q = params.query;

  if (Array.isArray(q)) {
    searchQuery = q[0] ?? "";
  } else if (typeof q === "string") {
    searchQuery = q;
  }

  /* ================= SALES QUERY ================= */
  // Removed '!inner' to ensure we see sales even if customer/store data is missing
  const { data: rawSales, error } = await supabase
    .from("sales")
    .select(
      `
      id,
      receipt_number,
      total_amount,
      discount,
      final_amount,
      payment_type,
      created_at,
      is_admin_sale,
      is_credit_sale,
      credit_customer_name,
      credit_paid,
      credit_amount_paid,
      customer:customers ( name ),
      store:stores ( name ),
      items:sale_items (
        quantity,
        unit_price,
        product:products ( name )
      )
    `
    )
    .order("created_at", { ascending: false });

  /* ================= ERROR UI ================= */
  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="bg-white border-2 border-red-200 rounded-2xl p-8 shadow-sm text-center max-w-md">
          <h2 className="text-2xl font-black text-red-600 uppercase mb-2">
            Failed to Load Sales
          </h2>
          <p className="text-gray-700 font-bold">{error.message}</p>
        </div>
      </div>
    );
  }

  /* ================= TRANSFORM DATA ================= */
  // Helper to safely extract name from Object OR Array
  const extractName = (
    entity: { name: string } | Array<{ name: string }> | null
  ): { name: string } | null => {
    if (!entity) return null;
    if (Array.isArray(entity)) {
      return entity.length > 0 ? { name: entity[0].name } : null;
    }
    return { name: entity.name };
  };

  const allSales: Sale[] = (rawSales as unknown as RawSale[]).map((sale) => ({
    id: sale.id,
    receipt_number: sale.receipt_number,
    total_amount: sale.total_amount,
    discount: sale.discount,
    final_amount: sale.final_amount,
    payment_type: sale.payment_type,
    created_at: sale.created_at,
    is_admin_sale: sale.is_admin_sale,
    is_credit_sale: sale.is_credit_sale,
    credit_customer_name: sale.credit_customer_name,
    credit_paid: sale.credit_paid,
    credit_amount_paid: sale.credit_amount_paid,
    // Use helper to fix array/object issues
    customer: extractName(sale.customer),
    store: extractName(sale.store),
    items:
      sale.items && Array.isArray(sale.items)
        ? sale.items.map((item) => ({
            quantity: item.quantity,
            unit_price: item.unit_price,
            product: extractName(item.product) || { name: "Unknown Product" },
          }))
        : null,
  }));

  /* ================= JS FILTERING ================= */
  // Filtering in JS allows checking Customer Name AND Store Name
  const filteredSales = searchQuery
    ? allSales.filter((sale) => {
        const query = searchQuery.toLowerCase();
        return (
          sale.receipt_number.toLowerCase().includes(query) ||
          sale.customer?.name.toLowerCase().includes(query) ||
          sale.store?.name.toLowerCase().includes(query) ||
          sale.credit_customer_name?.toLowerCase().includes(query)
        );
      })
    : allSales;

  /* ================= RENDER CLIENT ================= */
  return <AdminSalesClient sales={filteredSales} searchQuery={searchQuery} />;
}
