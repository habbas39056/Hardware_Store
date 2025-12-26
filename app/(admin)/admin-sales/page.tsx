import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import AdminSalesClient from "./client-wrapper";

type SearchParams = {
  query?: string | string[];
};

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

  let salesQuery = supabase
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

  /* ================= SEARCH FILTER ================= */

  if (searchQuery) {
    salesQuery = salesQuery.or(
      `receipt_number.ilike.%${searchQuery}%,credit_customer_name.ilike.%${searchQuery}%`
    );
  }

  const { data: sales, error } = await salesQuery;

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

  /* ================= RENDER CLIENT ================= */

  return <AdminSalesClient sales={sales ?? []} searchQuery={searchQuery} />;
}
