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
      .select('role, store_id')
      .eq('id', user.id)
      .single();

    if (!profile) {
      return Response.json({ error: 'Profile not found' }, { status: 404 });
    }

    // Build query based on user role
    let query = supabase
      .from('stores')
      .select('id, name')
      .order('name', { ascending: true });

    if (profile.role !== 'admin') {
      // Non-admin users can only see their own store
      query = query.eq('id', profile.store_id);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching stores:', error);
      return Response.json({ error: error.message }, { status: 500 });
    }

    return Response.json(data);
  } catch (error) {
    console.error('Unexpected error in GET /api/stores:', error);
    return Response.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}