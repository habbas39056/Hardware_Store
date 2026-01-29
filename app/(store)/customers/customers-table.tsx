import Link from "next/link";
import { Customer } from "@/app/actions/customer-actions";

export function CustomersTable({ customers }: { customers: Customer[] }) {
  if (customers.length === 0) {
    return (
      <div className="text-center py-10">
        <p className="text-slate-500 font-bold text-lg">No customers found.</p>
        <p className="text-slate-400 mt-2">Get started by creating your first customer.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full">
        <thead>
          <tr className="border-b-2 border-slate-100">
            <th scope="col" className="py-4 px-4 text-left text-sm font-black text-slate-600 uppercase tracking-wider">
              Name
            </th>
            <th scope="col" className="py-4 px-4 text-left text-sm font-black text-slate-600 uppercase tracking-wider">
              Email
            </th>
            <th scope="col" className="py-4 px-4 text-left text-sm font-black text-slate-600 uppercase tracking-wider">
              Phone
            </th>
            <th scope="col" className="py-4 px-4 text-left text-sm font-black text-slate-600 uppercase tracking-wider">
              Total Spent
            </th>
            <th scope="col" className="py-4 px-4 text-left text-sm font-black text-slate-600 uppercase tracking-wider">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {customers.map((customer) => (
            <tr key={customer.id} className="hover:bg-slate-50 transition-colors">
              <td className="py-4 px-4 whitespace-nowrap">
                <div className="font-bold text-slate-900">{customer.name}</div>
              </td>
              <td className="py-4 px-4 whitespace-nowrap">
                <div className="text-slate-600">{customer.email || "-"}</div>
              </td>
              <td className="py-4 px-4 whitespace-nowrap">
                <div className="text-slate-600">{customer.phone || "-"}</div>
              </td>
              <td className="py-4 px-4 whitespace-nowrap">
                <div className="font-black text-slate-900">Rs {customer.total_spent?.toFixed(2) || "0.00"}</div>
              </td>
              <td className="py-4 px-4 whitespace-nowrap">
                <Link
                  href={`/customers/${customer.id}`}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold transition-colors"
                >
                  <span>View</span>
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}