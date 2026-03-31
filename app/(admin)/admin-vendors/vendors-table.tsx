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
    <div className="bg-white rounded-3xl border-2 border-slate-100 shadow-sm overflow-hidden">
      <div className="overflow-x-auto scrollbar-hide">
        <table className="min-w-full text-left">
          <thead>
            <tr className="border-b-2 border-slate-100 bg-slate-50">
              <th
                scope="col"
                className="py-4 px-4 md:px-6 text-[10px] md:text-xs font-black text-slate-400 uppercase tracking-widest whitespace-nowrap"
              >
                Vendor Info
              </th>
              <th
                scope="col"
                className="py-4 px-4 md:px-6 text-[10px] md:text-xs font-black text-slate-400 uppercase tracking-widest whitespace-nowrap hidden sm:table-cell"
              >
                Contact
              </th>
              <th
                scope="col"
                className="py-4 px-4 md:px-6 text-[10px] md:text-xs font-black text-slate-400 uppercase tracking-widest whitespace-nowrap"
              >
                Current Balance
              </th>
              <th
                scope="col"
                className="py-4 px-4 md:px-6 text-[10px] md:text-xs font-black text-slate-400 uppercase tracking-widest text-center"
              >
                Action
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {vendors.map((vendor) => (
              <tr
                key={vendor.id}
                className="hover:bg-slate-50 transition-colors"
              >
                <td className="py-4 px-4 md:px-6">
                  <div className="font-black text-slate-900 uppercase tracking-tight text-sm md:text-base">{vendor.name}</div>
                  <div className="block sm:hidden text-[10px] font-bold text-slate-400 uppercase mt-0.5">
                    {vendor.phone || 'No Phone'}
                  </div>
                </td>
                <td className="py-4 px-4 md:px-6 whitespace-nowrap hidden sm:table-cell">
                  <div className="text-xs md:text-sm font-bold text-slate-600">
                    {vendor.phone && <div className="flex items-center gap-2"><span>P:</span> {vendor.phone}</div>}
                    {vendor.email && <div className="flex items-center gap-2 mt-1"><span>E:</span> {vendor.email}</div>}
                  </div>
                </td>
                <td className="py-4 px-4 md:px-6 whitespace-nowrap">
                  <div
                    className={`font-black text-sm md:text-xl uppercase tracking-tighter ${vendor.balance && vendor.balance > 0 ? "text-red-600" : "text-emerald-600"}`}
                  >
                    {vendor.balance !== undefined
                      ? formatCurrency(Math.abs(vendor.balance))
                      : formatCurrency(0)}
                    <span className="text-[10px] md:text-xs ml-1 opacity-70">
                      {vendor.balance && vendor.balance > 0
                        ? "Owed"
                        : vendor.balance && vendor.balance < 0
                          ? "Credit"
                          : "Clear"}
                    </span>
                  </div>
                </td>
                <td className="py-4 px-4 md:px-6 text-center">
                  <Button
                    asChild
                    variant="outline"
                    className="border-2 border-black text-black font-black uppercase tracking-widest text-[10px] rounded-xl hover:bg-black hover:text-white transition-all scale-90 md:scale-100"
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
