import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();

    const supabase = await createClient();

    // Verify user is authenticated
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return Response.json({ success: false, error: 'User not authenticated' }, { status: 401 });
    }

    // Get user's profile to check role and store
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, store_id")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      return Response.json({ success: false, error: 'Failed to get user profile' }, { status: 403 });
    }

    const name = formData.get("name") as string;
    const phone = formData.get("phone") as string;
    const email = formData.get("email") as string;

    // Validate required fields
    if (!name || name.trim().length === 0) {
      return Response.json({ success: false, error: 'Vendor name is required' }, { status: 400 });
    }

    // Create the vendor - associate with user's store
    const { data: vendor, error } = await supabase
      .from("vendors")
      .insert({
        store_id: profile.store_id,  // Associate with user's store
        name: name.trim(),
        phone: phone || null,
        email: email || null,
        balance: 0,
        total_paid: 0,
        total_received: 0
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating vendor:', error);
      return Response.json({ success: false, error: error.message }, { status: 500 });
    }

    return Response.json({ success: true, vendor: vendor });
  } catch (error) {
    console.error('Error creating vendor:', error);
    return Response.json({ success: false, error: 'Failed to create vendor' }, { status: 500 });
  }
}