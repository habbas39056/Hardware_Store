import { getCustomerSalesHistory } from "@/app/actions/customer-actions";
import { formatCurrency } from "@/lib/utils";

async function CustomerSalesHistory({ customerId }: { customerId: string }) {
  let sales = [];
  try {
    sales = await getCustomerSalesHistory(customerId);
  } catch (error) {
    console.error("Error fetching sales history:", error);
    return <p>Error loading purchase history.</p>;
  }

  if (sales.length === 0) {
    return <p>No purchase history available yet.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full">
        <thead>
          <tr className="border-b-2 border-slate-100">
            <th scope="col" className="py-4 px-4 text-left text-sm font-black text-slate-600 uppercase tracking-wider">
              Receipt #
            </th>
            <th scope="col" className="py-4 px-4 text-left text-sm font-black text-slate-600 uppercase tracking-wider">
              Date
            </th>
            <th scope="col" className="py-4 px-4 text-left text-sm font-black text-slate-600 uppercase tracking-wider">
              Total Amount
            </th>
            <th scope="col" className="py-4 px-4 text-left text-sm font-black text-slate-600 uppercase tracking-wider">
              Discount
            </th>
            <th scope="col" className="py-4 px-4 text-left text-sm font-black text-slate-600 uppercase tracking-wider">
              Final Amount
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {sales.map((sale) => (
            <tr key={sale.id} className="hover:bg-slate-50 transition-colors">
              <td className="py-4 px-4 whitespace-nowrap">
                <div className="font-bold text-slate-900">{sale.receipt_number}</div>
              </td>
              <td className="py-4 px-4 whitespace-nowrap">
                <div className="text-slate-600">{new Date(sale.created_at).toLocaleDateString()}</div>
              </td>
              <td className="py-4 px-4 whitespace-nowrap">
                <div className="text-slate-600">{formatCurrency(sale.total_amount)}</div>
              </td>
              <td className="py-4 px-4 whitespace-nowrap">
                <div className="text-slate-600">{formatCurrency(sale.discount || 0)}</div>
              </td>
              <td className="py-4 px-4 whitespace-nowrap">
                <div className="font-black text-slate-900">{formatCurrency(sale.final_amount || 0)}</div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default CustomerSalesHistory;