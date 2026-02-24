import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

export async function POST(request: NextRequest, { params }: { params: Promise<{ vendorId: string }> }) {
  try {
    // Create a FormData object manually since we're handling a POST request
    const formData = await request.formData();

    const supabase = await createClient();

    // Get the current user to verify authorization
    const { data: { user }, error: userError } = await supabase.auth.getUser();

    if (!user || userError) {
      return new Response(JSON.stringify({
        success: false,
        error: "User not authenticated"
      }), {
        status: 401,
        headers: {
          'Content-Type': 'application/json',
        },
      });
    }

    // Verify user has access to the store
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("store_id, role")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      return new Response(JSON.stringify({
        success: false,
        error: "Failed to get user profile"
      }), {
        status: 403,
        headers: {
          'Content-Type': 'application/json',
        },
      });
    }

    const amountStr = formData.get("amount") as string;
    const paymentType = formData.get("payment_type") as string;
    const description = formData.get("description") as string;

    if (!amountStr) {
      return new Response(JSON.stringify({
        success: false,
        error: "Amount is required"
      }), {
        status: 400,
        headers: {
          'Content-Type': 'application/json',
        },
      });
    }

    const amount = parseFloat(amountStr);
    if (isNaN(amount)) {
      return new Response(JSON.stringify({
        success: false,
        error: "Invalid amount"
      }), {
        status: 400,
        headers: {
          'Content-Type': 'application/json',
        },
      });
    }

    // Verify the vendor exists and belongs to the store
    const { vendorId } = await params;
    const { data: vendor, error: vendorError } = await supabase
      .from("vendors")
      .select("id, balance, total_paid, total_received")
      .eq("id", vendorId)
      .eq("store_id", profile.store_id)
      .single();

    if (vendorError || !vendor) {
      return new Response(JSON.stringify({
        success: false,
        error: "Vendor not found or doesn't belong to this store"
      }), {
        status: 404,
        headers: {
          'Content-Type': 'application/json',
        },
      });
    }

    // Insert the payment record
    const { data: paymentData, error: paymentError } = await supabase
      .from("vendor_payments")
      .insert([{
        vendor_id: vendorId,
        store_id: profile.store_id,
        amount: amount,
        payment_type: paymentType || 'payment',
        description: description || '',
        payment_date: new Date().toISOString(),
      }])
      .select()
      .single();

    if (paymentError) {
      return new Response(JSON.stringify({
        success: false,
        error: `Failed to create vendor payment: ${paymentError.message}`
      }), {
        status: 500,
        headers: {
          'Content-Type': 'application/json',
        },
      });
    }

    // Update the vendor's balance based on the payment
    const newBalance = (vendor.balance || 0) - amount; // Subtract payment amount from balance

    const { error: balanceError } = await supabase
      .from("vendors")
      .update({
        balance: newBalance,
        total_paid: amount > 0 ? (vendor.total_paid || 0) + amount : vendor.total_paid,
        total_received: amount < 0 ? (vendor.total_received || 0) + Math.abs(amount) : vendor.total_received
      })
      .eq("id", vendorId);

    if (balanceError) {
      console.error("Error updating vendor balance:", balanceError);
      // Continue anyway
    }

    // Revalidate the vendor page to show the updated information
    revalidatePath(`/vendors/${vendorId}`);

    // Return a response indicating success
    return new Response(JSON.stringify({
      success: true,
      message: "Payment added successfully"
    }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  } catch (error) {
    console.error('Error adding vendor payment:', error);
    return new Response(JSON.stringify({
      success: false,
      error: error instanceof Error ? error.message : 'An unknown error occurred'
    }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }
}