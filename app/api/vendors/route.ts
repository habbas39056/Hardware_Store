import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const storeId = searchParams.get('storeId');

  try {
    const supabase = await createClient();

    // Verify user is authenticated
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return Response.json({ success: false, error: 'User not authenticated' }, { status: 401 });
    }

    // Get user's profile to check role
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, store_id")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      return Response.json({ success: false, error: 'Failed to get user profile' }, { status: 403 });
    }

    // For store users, only allow access to their own store's vendors
    // For admin users, allow access to all vendors
    let query;
    if (profile.role === 'admin') {
      query = supabase.from('vendors').select('id, name, email, phone, balance, total_paid, total_received, created_at');
    } else {
      // Store users can only access vendors from their own store
      query = supabase.from('vendors').select('id, name, email, phone, balance, total_paid, total_received, created_at')
        .eq('store_id', profile.store_id);
    }

    const { data, error } = await query.order('name', { ascending: true });

    if (error) {
      throw error;
    }

    return Response.json({ success: true, vendors: data });
  } catch (error) {
    console.error('Error fetching vendors:', error);
    return Response.json({ success: false, error: 'Failed to fetch vendors' }, { status: 500 });
  }
}