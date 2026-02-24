import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const storeId = searchParams.get('storeId');

  if (!storeId) {
    return Response.json({ message: 'Store ID is required' }, { status: 400 });
  }

  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('customers')
      .select('id, name')
      .eq('store_id', storeId);

    if (error) {
      throw error;
    }

    return Response.json(data);
  } catch (error) {
    console.error('Error fetching customers:', error);
    return Response.json({ message: 'Failed to fetch customers' }, { status: 500 });
  }
}