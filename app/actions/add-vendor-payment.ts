import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export async function addVendorPayment(formData: FormData) {
  "use server";

  const supabase = await createClient();

  // Get the current user to verify authorization
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (!user || userError) {
    throw new Error("User not authenticated");
  }

  // Verify user has access to the store
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("store_id, role")
    .eq("id", user.id)
    .single();

  if (profileError || !profile) {
    throw new Error("Failed to get user profile");
  }

  const vendorId = formData.get("vendor_id") as string;
  const amountStr = formData.get("amount") as string;
  const paymentType = formData.get("payment_type") as string;
  const description = formData.get("description") as string;

  if (!vendorId || !amountStr) {
    throw new Error("Missing required fields");
  }

  const amount = parseFloat(amountStr);
  if (isNaN(amount)) {
    throw new Error("Invalid amount");
  }

  // Verify the vendor exists and belongs to the store
  const { data: vendor, error: vendorError } = await supabase
    .from("vendors")
    .select("id, balance, total_paid, total_received")
    .eq("id", vendorId)
    .eq("store_id", profile.store_id)
    .single();

  if (vendorError || !vendor) {
    throw new Error("Vendor not found or doesn't belong to this store");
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
    throw new Error(`Failed to create vendor payment: ${paymentError.message}`);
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

  // Redirect back to the vendor page
  redirect(`/vendors/${vendorId}`);
}