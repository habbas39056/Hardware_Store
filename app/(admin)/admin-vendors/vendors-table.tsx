import { getVendors, searchVendors } from "@/app/actions/admin-vendor-actions";
import { formatCurrency } from "@/lib/utils";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export async function AdminVendorsTable({ query }: { query: string }) {
  let vendors = [];

  try {
    if (query) {
      vendors = await searchVendors(query);
    } else {
      vendors = await getVendors();
    }
  } catch (error) {
    console.error("Error fetching vendors:", error);
    return <p className="text-red-500">Failed to load vendors.</p>;
  }

  if (vendors.length === 0) {
    return (
      <div className="bg-white rounded-3xl border-2 border-slate-100 p-12 text-center">
        <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight mb-2">
          No Vendors Found
        </h3>
        <p className="text-slate-600 mb-6">
          {query
            ? `No vendors match your search for "${query}".`
            : "You haven't added any vendors yet."}
        </p>
        <Button
          asChild
          className="bg-slate-900 hover:bg-slate-800 text-white px-6 py-3 rounded-xl font-bold uppercase tracking-wide"
        >
          <Link href="/admin-vendors/create">Add Your First Vendor</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl border-2 border-slate-100 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full">
          <thead>
            <tr className="border-b-2 border-slate-100">
              <th
                scope="col"
                className="py-4 px-6 text-left text-sm font-black text-slate-600 uppercase tracking-wider"
              >
                Name
              </th>
              <th
                scope="col"
                className="py-4 px-6 text-left text-sm font-black text-slate-600 uppercase tracking-wider"
              >
                Contact
              </th>
              <th
                scope="col"
                className="py-4 px-6 text-left text-sm font-black text-slate-600 uppercase tracking-wider"
              >
                Balance
              </th>
              <th
                scope="col"
                className="py-4 px-6 text-left text-sm font-black text-slate-600 uppercase tracking-wider"
              >
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {vendors.map((vendor) => (
              <tr
                key={vendor.id}
                className="hover:bg-slate-50 transition-colors"
              >
                <td className="py-4 px-6 whitespace-nowrap">
                  <div className="font-black text-slate-900">{vendor.name}</div>
                </td>
                <td className="py-4 px-6 whitespace-nowrap">
                  <div className="text-slate-600">
                    {vendor.phone && <div>Phone: {vendor.phone}</div>}
                    {vendor.email && <div>Email: {vendor.email}</div>}
                  </div>
                </td>
                <td className="py-4 px-6 whitespace-nowrap">
                  <div
                    className={`font-black text-lg ${vendor.balance && vendor.balance > 0 ? "text-red-600" : "text-green-600"}`}
                  >
                    {vendor.balance !== undefined
                      ? formatCurrency(Math.abs(vendor.balance))
                      : formatCurrency(0)}
                    {vendor.balance && vendor.balance > 0
                      ? " OWED"
                      : vendor.balance && vendor.balance < 0
                        ? " CREDIT"
                        : ""}
                  </div>
                </td>
                <td className="py-4 px-6 whitespace-nowrap">
                  <Button
                    asChild
                    variant="outline"
                    className="border-2 border-slate-900 text-white mr-2"
                  >
                    <Link href={`/admin-vendors/${vendor.id}`}>View</Link>
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
