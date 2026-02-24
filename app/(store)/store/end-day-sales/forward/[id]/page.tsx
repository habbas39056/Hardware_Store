import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';

export default async function ForwardSalePage({ params }: { params: { id: string } }) {
  const supabase = await createClient();

  // Get session
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    redirect('/login');
  }

  // Get user profile
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, role, store_id')
    .eq('id', user.id)
    .single();

  if (profileError || !profile) {
    redirect('/login');
  }

  // Get the sale record
  const { data: sale, error: saleError } = await supabase
    .from('end_day_sales')
    .select(`
      *,
      store:stores!store_id(name)
    `)
    .eq('id', params.id)
    .single();

  if (saleError || !sale) {
    redirect('/store/end-day-sales');
  }

  // Check permissions - user must own the store or be admin
  if (profile.role !== 'admin' && sale.store_id !== profile.store_id) {
    redirect('/store/end-day-sales');
  }

  // Get available forwarding destinations
  const { data: forwardingRules, error: rulesError } = await supabase
    .from('store_forwarding_rules')
    .select(`
      *,
      destination_store:stores!destination_store_id(name)
    `)
    .eq('source_store_id', sale.store_id)
    .eq('is_active', true);

  if (rulesError) {
    console.error('Error fetching forwarding rules:', rulesError);
  }

  // Handle form submission
  async function forwardSale(formData: FormData) {
    'use server';

    const supabase = await createClient();
    const destinationStoreId = formData.get('destination_store_id') as string;

    // Get session
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      throw new Error('Unauthorized');
    }

    // Get user profile
    const { data: profile } = await supabase
      .from('profiles')
      .select('id, role, store_id')
      .eq('id', user.id)
      .single();

    if (!profile) {
      throw new Error('Profile not found');
    }

    // Validate permissions - user can forward if they own the store or received the sale
    if (profile.role !== 'admin' && 
        sale.store_id !== profile.store_id && 
        sale.forwarded_to_store_id !== profile.store_id) {
      throw new Error('Forbidden');
    }

    // Update the sale to forwarded status
    const { error } = await supabase
      .from('end_day_sales')
      .update({
        status: 'forwarded',
        forwarded_to_store_id: destinationStoreId,
        updated_at: new Date().toISOString()
      })
      .eq('id', params.id);

    if (error) {
      throw new Error(error.message);
    }

    redirect('/store/end-day-sales');
  }

  return (
    <div className="container mx-auto py-10">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-2xl font-bold mb-6">Forward End Day Sale</h1>
        
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">Sale Details</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-600">Date Submitted</p>
              <p className="font-medium">{new Date(sale.date_submitted).toLocaleDateString()}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">From Store</p>
              <p className="font-medium">{sale.store?.name}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Total Sales</p>
              <p className="font-medium">Rs. {parseFloat(sale.total_sales_amount.toString()).toFixed(2)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Transactions</p>
              <p className="font-medium">{sale.total_transactions}</p>
            </div>
          </div>
        </div>

        {forwardingRules && forwardingRules.length > 0 ? (
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold mb-4">Select Destination Store</h2>
            <form action={forwardSale}>
              <div className="mb-4">
                <label htmlFor="destination_store_id" className="block text-sm font-medium text-gray-700 mb-2">
                  Destination Store
                </label>
                <select
                  id="destination_store_id"
                  name="destination_store_id"
                  className="w-full p-2 border border-gray-300 rounded-md"
                  required
                >
                  <option value="">Select a destination store</option>
                  {forwardingRules.map((rule: any) => (
                    <option key={rule.id} value={rule.destination_store_id}>
                      {rule.destination_store?.name}
                    </option>
                  ))}
                </select>
              </div>
              
              <div className="flex space-x-4">
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                >
                  Forward Sale
                </button>
                <a
                  href="/store/end-day-sales"
                  className="px-4 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400"
                >
                  Cancel
                </a>
              </div>
            </form>
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold mb-2">No Forwarding Rules Found</h2>
            <p className="text-gray-600 mb-4">
              There are no active forwarding rules configured for your store. Contact your administrator to set up forwarding rules.
            </p>
            <a
              href="/store/end-day-sales"
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              Back to Sales
            </a>
          </div>
        )}
      </div>
    </div>
  );
}