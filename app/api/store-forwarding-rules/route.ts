import { createClient } from '@/lib/supabase/server';
import { NextRequest } from 'next/server';
import { validateForwardingRule } from '@/lib/end-day-sales-validation';

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    // Get session to check user role
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user is admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (!profile || profile.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Get all forwarding rules with store names
    const { data, error } = await supabase
      .from('store_forwarding_rules')
      .select(`
        *,
        source_store:stores!source_store_id(name),
        destination_store:stores!destination_store_id(name),
        created_by_user:profiles!created_by(full_name)
      `)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching forwarding rules:', error);
      return Response.json({ error: error.message }, { status: 500 });
    }

    return Response.json(data);
  } catch (error) {
    console.error('Unexpected error in GET /api/store-forwarding-rules:', error);
    return Response.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    // Get session to check user role
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user is admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (!profile || profile.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const { source_store_id, destination_store_id, is_active = true } = body;

    // Validate input
    const validationErrors = validateForwardingRule({
      source_store_id,
      destination_store_id,
      is_active
    });

    if (validationErrors.length > 0) {
      return Response.json({ error: 'Validation failed', details: validationErrors }, { status: 400 });
    }

    // Check if rule already exists
    const { data: existingRule } = await supabase
      .from('store_forwarding_rules')
      .select('*')
      .eq('source_store_id', source_store_id)
      .eq('destination_store_id', destination_store_id)
      .single();

    if (existingRule) {
      return Response.json({ error: 'Forwarding rule already exists for this store pair' }, { status: 409 });
    }

    // Insert new forwarding rule
    const { data, error } = await supabase
      .from('store_forwarding_rules')
      .insert([{
        source_store_id,
        destination_store_id,
        created_by: user.id,
        is_active
      }])
      .select()
      .single();

    if (error) {
      console.error('Error inserting forwarding rule:', error);
      return Response.json({ error: error.message }, { status: 500 });
    }

    return Response.json(data);
  } catch (error) {
    console.error('Unexpected error in POST /api/store-forwarding-rules:', error);
    return Response.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    // Get session to check user role
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user is admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (!profile || profile.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const { id, is_active } = body;

    // Validate input
    if (!id) {
      return Response.json({ error: 'Rule ID is required' }, { status: 400 });
    }

    // Update forwarding rule
    const { data, error } = await supabase
      .from('store_forwarding_rules')
      .update({ is_active, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error updating forwarding rule:', error);
      return Response.json({ error: error.message }, { status: 500 });
    }

    return Response.json(data);
  } catch (error) {
    console.error('Unexpected error in PUT /api/store-forwarding-rules:', error);
    return Response.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}