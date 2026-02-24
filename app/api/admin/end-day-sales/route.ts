import { createClient } from '@/lib/supabase/server';
import { NextRequest } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    // Get session to check user role
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check user role
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (!profile || profile.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Admin should see only sales that are meant for them:
    // 1. Sales that are directly linked to admin (no forwarding rules for originating store)
    // 2. Sales that have been forwarded to stores with no further forwarding rules
    // 3. Sales that have been marked as reviewed
    
    // First, get all forwarding rules to identify stores that have no outgoing rules
    const { data: allRules } = await supabase
      .from('store_forwarding_rules')
      .select('source_store_id')
      .eq('is_active', true);

    // Get all stores that have forwarding rules
    const storesWithRules = allRules ? [...new Set(allRules.map(rule => rule.source_store_id))] : [];
    
    // Query for sales that are meant for admin
    let query = supabase
      .from('end_day_sales')
      .select(`
        *,
        store:stores!store_id(name),
        user:profiles!user_id(full_name),
        forwarded_to_store:stores!forwarded_to_store_id(name),
        reviewed_by_user:profiles!reviewed_by(full_name)
      `)
      .order('created_at', { ascending: false });

    // Filter for sales that are meant for admin:
    // 1. Sales from stores that don't have forwarding rules (direct to admin)
    // 2. Sales that have been reviewed
    // 3. Sales forwarded to stores that don't have further forwarding rules
    
    // Build the filter conditions
    if (storesWithRules.length > 0) {
      // If there are stores with rules, we need to filter in multiple steps
      // First, get sales from stores without forwarding rules (direct to admin)
      const { data: directSales, error: directError } = await supabase
        .from('end_day_sales')
        .select(`
          *,
          store:stores!store_id(name),
          user:profiles!user_id(full_name),
          forwarded_to_store:stores!forwarded_to_store_id(name),
          reviewed_by_user:profiles!reviewed_by(full_name)
        `)
        .not('store_id', 'in', `(${storesWithRules.join(',')})`) // Exclude stores with rules
        .eq('status', 'draft');

      if (directError) {
        console.error('Error fetching direct sales:', directError);
        return Response.json({ error: directError.message }, { status: 500 });
      }

      // Get reviewed sales
      const { data: reviewedSales, error: reviewedError } = await supabase
        .from('end_day_sales')
        .select(`
          *,
          store:stores!store_id(name),
          user:profiles!user_id(full_name),
          forwarded_to_store:stores!forwarded_to_store_id(name),
          reviewed_by_user:profiles!reviewed_by(full_name)
        `)
        .eq('status', 'reviewed');

      if (reviewedError) {
        console.error('Error fetching reviewed sales:', reviewedError);
        return Response.json({ error: reviewedError.message }, { status: 500 });
      }

      // Get sales forwarded to stores that have no further rules
      const { data: forwardedSales, error: forwardedError } = await supabase
        .from('end_day_sales')
        .select(`
          *,
          store:stores!store_id(name),
          user:profiles!user_id(full_name),
          forwarded_to_store:stores!forwarded_to_store_id(name),
          reviewed_by_user:profiles!reviewed_by(full_name)
        `)
        .not('forwarded_to_store_id', 'in', `(${storesWithRules.join(',')})`) // Exclude stores with further rules
        .neq('status', 'reviewed'); // Not already reviewed

      if (forwardedError) {
        console.error('Error fetching forwarded sales:', forwardedError);
        return Response.json({ error: forwardedError.message }, { status: 500 });
      }

      // Combine all results
      const allSales = [...directSales, ...reviewedSales, ...forwardedSales];
      
      // Sort by created_at descending
      allSales.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      
      return Response.json(allSales);
    } else {
      // If no stores have rules, get all sales (they're all direct to admin)
      const { data: allSales, error: allError } = await supabase
        .from('end_day_sales')
        .select(`
          *,
          store:stores!store_id(name),
          user:profiles!user_id(full_name),
          forwarded_to_store:stores!forwarded_to_store_id(name),
          reviewed_by_user:profiles!reviewed_by(full_name)
        `)
        .order('created_at', { ascending: false });

      if (allError) {
        console.error('Error fetching all sales:', allError);
        return Response.json({ error: allError.message }, { status: 500 });
      }

      return Response.json(allSales);
    }

    } catch (error) {
    console.error('Unexpected error in GET /api/end-day-sales/admin:', error);
    return Response.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}