import { getCustomerById } from "@/app/actions/customer-actions";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { EditCustomerForm } from "../edit-form";
import CustomerSalesHistory from "./sales-history";
import { Suspense } from "react";

export default async function CustomerDetailPage({
  params
}: {
  params: Promise<{ id: string }>
}) {
  const resolvedParams = await params;
  const { id } = resolvedParams;
  const supabase = await createClient();

  // Verify user is authenticated
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  let customer;
  try {
    customer = await getCustomerById(id);
  } catch (error: any) {
    console.error("Error fetching customer:", error);

    // Check if user is admin to see if this is a cross-store access issue
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("store_id, role")
      .eq("id", user.id)
      .single();

    // If user is admin, check if customer exists in any store
    if (!profileError && profile && profile.role === 'admin') {
      const resolvedParams = await params;
      const { data: customerCheck, error: customerCheckError } = await supabase
        .from("customers")
        .select("id, name, store_id")
        .eq("id", resolvedParams.id)
        .single();

      if (customerCheck && !customerCheckError) {
        // Customer exists but user doesn't have access (store mismatch)
        return (
          <div className="p-8 max-w-7xl mx-auto">
            <div className="bg-yellow-50 border-2 border-yellow-200 rounded-3xl p-10 max-w-lg text-center shadow-xl">
              <h2 className="text-2xl font-black text-yellow-900 uppercase tracking-tight mb-2">
                Access Restricted
              </h2>
              <p className="text-lg font-bold text-yellow-800">
                You don't have permission to view this customer.
                The customer exists in a different store.
              </p>
              <div className="mt-6">
                <a
                  href="/customers"
                  className="inline-block bg-slate-900 hover:bg-slate-800 text-white px-6 py-3 rounded-xl font-bold uppercase tracking-wide"
                >
                  Go Back to Customers
                </a>
              </div>
            </div>
          </div>
        );
      }
    }

    // For regular users, we can't determine if customer exists in another store due to security
    // So we show a generic message
    return (
      <div className="p-8 max-w-7xl mx-auto">
        <div className="bg-red-50 border-2 border-red-200 rounded-3xl p-10 max-w-lg text-center shadow-xl">
          <h2 className="text-2xl font-black text-red-900 uppercase tracking-tight mb-2">
            Customer Not Found
          </h2>
          <p className="text-lg font-bold text-red-800">
            The requested customer does not exist or may have been deleted.
          </p>
          <div className="mt-6">
            <a
              href="/customers"
              className="inline-block bg-slate-900 hover:bg-slate-800 text-white px-6 py-3 rounded-xl font-bold uppercase tracking-wide"
            >
              Go Back to Customers
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-4xl font-black text-slate-900 uppercase tracking-tighter leading-none">
            Customer Details
          </h1>
          <p className="text-slate-600 mt-2">View and manage customer information</p>
        </div>
        <Button asChild className="bg-slate-900 hover:bg-slate-800 text-white px-6 py-3 rounded-xl font-bold uppercase tracking-wide">
          <Link href="/customers">Back to Customers</Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <div className="bg-white rounded-3xl border-2 border-slate-100 p-6 shadow-sm">
            <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight mb-6 flex items-center gap-2">
              Personal Information
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <p className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-1">Name</p>
                <p className="font-bold text-slate-900">{customer.name}</p>
              </div>
              <div>
                <p className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-1">Email</p>
                <p className="font-bold text-slate-900">{customer.email || "-"}</p>
              </div>
              <div>
                <p className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-1">Phone</p>
                <p className="font-bold text-slate-900">{customer.phone || "-"}</p>
              </div>
              <div>
                <p className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-1">Member Since</p>
                <p className="font-bold text-slate-900">{new Date(customer.created_at).toLocaleDateString()}</p>
              </div>
              {customer.address && (
                <div className="md:col-span-2">
                  <p className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-1">Address</p>
                  <p className="font-bold text-slate-900">{customer.address}</p>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-3xl border-2 border-slate-100 p-6 shadow-sm">
            <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight mb-6 flex items-center gap-2">
              Purchase History
            </h2>
            <Suspense fallback={<p className="text-slate-500 font-bold">Loading purchase history...</p>}>
              <CustomerSalesHistory customerId={id} />
            </Suspense>
          </div>
        </div>

        <div className="lg:col-span-1">
          <div className="bg-white rounded-3xl border-2 border-slate-100 p-6 shadow-sm sticky top-8">
            <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight mb-6 flex items-center gap-2">
              Financial Summary
            </h2>
            <div className="space-y-4 mb-6">
              <div className="flex justify-between items-center p-4 bg-slate-50 rounded-xl">
                <div className="font-bold text-slate-700">Total Spent</div>
                <div className="font-black text-2xl text-green-600">Rs {customer.total_spent?.toFixed(2) || "0.00"}</div>
              </div>
              <div className="flex justify-between items-center p-4 bg-slate-50 rounded-xl">
                <div className="font-bold text-slate-700">Credit Due</div>
                <div className="font-black text-2xl text-red-600">Rs {customer.total_credit_due?.toFixed(2) || "0.00"}</div>
              </div>
              <div className="flex justify-between items-center p-4 bg-slate-50 rounded-xl">
                <div className="font-bold text-slate-700">Opening Balance</div>
                <div className="font-black text-2xl text-blue-600">Rs {customer.opening_balance?.toFixed(2) || "0.00"}</div>
              </div>
              <div className="flex justify-between items-center p-4 bg-slate-50 rounded-xl">
                <div className="font-bold text-slate-700">Credit Limit</div>
                <div className="font-black text-2xl text-purple-600">Rs {customer.credit_limit?.toFixed(2) || "0.00"}</div>
              </div>
              <div className="flex justify-between items-center p-4 bg-slate-50 rounded-xl">
                <div className="font-bold text-slate-700">Credit Taken</div>
                <div className="font-black text-2xl text-orange-600">Rs {customer.credit_taken?.toFixed(2) || "0.00"}</div>
              </div>
              <div className={`flex justify-between items-center p-4 bg-slate-50 rounded-xl ${
                (customer.credit_available || 0) < 0 ? 'bg-red-100' : 'bg-green-50'
              }`}>
                <div className="font-bold text-slate-700">Credit Available</div>
                <div className={`font-black text-2xl ${
                  (customer.credit_available || 0) < 0 ? 'text-red-600' : 'text-green-600'
                }`}>
                  Rs {customer.credit_available?.toFixed(2) || "0.00"}
                </div>
              </div>
            </div>

            <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight mb-6 flex items-center gap-2">
              Edit Customer
            </h2>
            <EditCustomerForm customer={customer} />
          </div>
        </div>
      </div>
    </div>
  );
}