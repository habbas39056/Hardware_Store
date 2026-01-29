// To this:
import {
  getVendorById,
  getVendorPOs,
  updateVendor,
} from "@/app/actions/admin-vendor-actions";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { EditVendorForm } from "../edit-form";

export default async function VendorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = await params;
  const { id } = resolvedParams;

  const supabase = await createClient();

  // Verify user is authenticated and is admin
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  // Get user's profile to check role
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || profile.role !== "admin") {
    redirect("/store-dashboard"); // Redirect non-admins to store dashboard
  }

  let vendor;
  try {
    vendor = await getVendorById(id);
  } catch (error) {
    console.error("Error fetching vendor:", error);
    return (
      <div className="p-8 max-w-7xl mx-auto">
        <div className="bg-red-50 border-2 border-red-200 rounded-3xl p-10 max-w-lg text-center shadow-xl">
          <h2 className="text-2xl font-black text-red-900 uppercase tracking-tight mb-2">
            Vendor Not Found
          </h2>
          <p className="text-lg font-bold text-red-800">
            The requested vendor does not exist or may have been deleted.
          </p>
          <div className="mt-6">
            <a
              href="/admin-vendors"
              className="inline-block bg-slate-900 hover:bg-slate-800 text-white px-6 py-3 rounded-xl font-bold uppercase tracking-wide"
            >
              Go Back to Vendors
            </a>
          </div>
        </div>
      </div>
    );
  }

  // Get vendor purchase orders
  let vendorPOs = [];
  try {
    vendorPOs = await getVendorPOs(id);
  } catch (error) {
    console.error("Error fetching vendor POs:", error);
    // Continue without POs
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-4xl font-black text-slate-900 uppercase tracking-tighter leading-none">
            Vendor Details
          </h1>
          <p className="text-slate-600 mt-2">
            View and manage vendor information
          </p>
        </div>
        <Button
          asChild
          className="bg-slate-900 hover:bg-slate-800 text-white px-6 py-3 rounded-xl font-bold uppercase tracking-wide"
        >
          <Link href="/admin-vendors">Back to Vendors</Link>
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
                <p className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Name
                </p>
                <p className="font-bold text-slate-900">{vendor.name}</p>
              </div>
              <div>
                <p className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Email
                </p>
                <p className="font-bold text-slate-900">
                  {vendor.email || "-"}
                </p>
              </div>
              <div>
                <p className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Phone
                </p>
                <p className="font-bold text-slate-900">
                  {vendor.phone || "-"}
                </p>
              </div>
              <div>
                <p className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Member Since
                </p>
                <p className="font-bold text-slate-900">
                  {new Date(vendor.created_at).toLocaleDateString()}
                </p>
              </div>
              {vendor.address && (
                <div className="md:col-span-2">
                  <p className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Address
                  </p>
                  <p className="font-bold text-slate-900">{vendor.address}</p>
                </div>
              )}
            </div>
          </div>

          {/* Purchase Orders Section */}
          <div className="bg-white rounded-3xl border-2 border-slate-100 p-6 shadow-sm">
            <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight mb-6 flex items-center gap-2">
              Associated Purchase Orders
            </h2>

            {vendorPOs.length === 0 ? (
              <p className="text-slate-500 font-bold">
                No purchase orders associated with this vendor yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full">
                  <thead>
                    <tr className="border-b-2 border-slate-100">
                      <th
                        scope="col"
                        className="py-4 px-4 text-left text-sm font-black text-slate-600 uppercase tracking-wider"
                      >
                        PO Number
                      </th>
                      <th
                        scope="col"
                        className="py-4 px-4 text-left text-sm font-black text-slate-600 uppercase tracking-wider"
                      >
                        Date
                      </th>
                      <th
                        scope="col"
                        className="py-4 px-4 text-left text-sm font-black text-slate-600 uppercase tracking-wider"
                      >
                        Total Amount
                      </th>
                      <th
                        scope="col"
                        className="py-4 px-4 text-left text-sm font-black text-slate-600 uppercase tracking-wider"
                      >
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {vendorPOs.map((po) => (
                      <tr
                        key={po.id}
                        className="hover:bg-slate-50 transition-colors"
                      >
                        <td className="py-4 px-4 whitespace-nowrap">
                          <div className="font-bold text-slate-900">
                            {po.po_number}
                          </div>
                        </td>
                        <td className="py-4 px-4 whitespace-nowrap">
                          <div className="text-slate-600">
                            {new Date(po.created_at).toLocaleDateString()}
                          </div>
                        </td>
                        <td className="py-4 px-4 whitespace-nowrap">
                          <div className="font-black text-slate-900">
                            Rs {po.total_amount?.toFixed(2) || "0.00"}
                          </div>
                        </td>
                        <td className="py-4 px-4 whitespace-nowrap">
                          <div
                            className={`font-bold px-3 py-1 rounded-full text-xs uppercase ${
                              po.status === "approved"
                                ? "bg-green-100 text-green-800"
                                : po.status === "pending"
                                  ? "bg-yellow-100 text-yellow-800"
                                  : po.status === "rejected"
                                    ? "bg-red-100 text-red-800"
                                    : "bg-gray-100 text-gray-800"
                            }`}
                          >
                            {po.status}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-1">
          <div className="bg-white rounded-3xl border-2 border-slate-100 p-6 shadow-sm sticky top-8">
            <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight mb-6 flex items-center gap-2">
              Financial Summary
            </h2>
            <div className="space-y-4 mb-6">
              <div className="flex justify-between items-center p-4 bg-slate-50 rounded-xl">
                <div className="font-bold text-slate-700">Balance</div>
                <div
                  className={`font-black text-2xl ${vendor.balance && vendor.balance > 0 ? "text-red-600" : "text-green-600"}`}
                >
                  {vendor.balance !== undefined
                    ? `Rs ${Math.abs(vendor.balance).toFixed(2)}`
                    : "Rs 0.00"}
                  {vendor.balance && vendor.balance > 0
                    ? " OWED"
                    : vendor.balance && vendor.balance < 0
                      ? " CREDIT"
                      : ""}
                </div>
              </div>
              <div className="flex justify-between items-center p-4 bg-slate-50 rounded-xl">
                <div className="font-bold text-slate-700">Total Paid</div>
                <div className="font-black text-2xl text-blue-600">
                  Rs {vendor.total_paid?.toFixed(2) || "0.00"}
                </div>
              </div>
              <div className="flex justify-between items-center p-4 bg-slate-50 rounded-xl">
                <div className="font-bold text-slate-700">Total Received</div>
                <div className="font-black text-2xl text-purple-600">
                  Rs {vendor.total_received?.toFixed(2) || "0.00"}
                </div>
              </div>
            </div>

            <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight mb-6 flex items-center gap-2">
              Edit Vendor
            </h2>
            <EditVendorForm vendor={vendor} updateVendorAction={updateVendor} />
          </div>
        </div>
      </div>
    </div>
  );
}
