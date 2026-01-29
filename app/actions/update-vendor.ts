"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export async function updateVendor(formData: FormData) {
  const supabase = await createClient();

  // Get the current user to verify authorization
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (!user || userError) {
    return {
      errors: {},
      message: "User not authenticated",
    };
  }

  // Verify user has access to the store
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("store_id, role")
    .eq("id", user.id)
    .single();

  if (profileError || !profile) {
    return {
      errors: {},
      message: "Failed to get user profile",
    };
  }

  const vendorId = formData.get("vendor_id") as string;
  const name = formData.get("name") as string;
  const phone = formData.get("phone") as string;
  const email = formData.get("email") as string;
  const address = formData.get("address") as string;
  const balanceStr = formData.get("balance") as string;
  const balance = balanceStr ? parseFloat(balanceStr) : undefined;

  // Validate required fields
  const errors: any = {};

  if (!name || name.trim().length === 0) {
    errors.name = ["Vendor name is required"];
  }

  if (Object.keys(errors).length > 0) {
    return {
      errors,
      message: "Failed to update vendor.",
    };
  }

  try {
    const updateData: any = {
      name: name.trim(),
    };

    if (phone !== undefined) updateData.phone = phone || null;
    if (email !== undefined) updateData.email = email || null;
    if (address !== undefined) updateData.address = address || null;
    if (balance !== undefined && !isNaN(balance)) updateData.balance = balance;

    // Verify the vendor belongs to the same store
    const { data: vendor, error: vendorError } = await supabase
      .from("vendors")
      .select("store_id")
      .eq("id", vendorId)
      .eq("store_id", profile.store_id)
      .single();

    if (vendorError || !vendor) {
      return {
        errors: {},
        message: "Vendor not found or doesn't belong to this store",
      };
    }

    const { error } = await supabase
      .from("vendors")
      .update(updateData)
      .eq("id", vendorId);

    if (error) {
      throw new Error(error.message);
    }

    // Revalidate the vendor page
    revalidatePath(`/vendors/${vendorId}`);

    // Redirect back to the vendor page
    redirect(`/vendors/${vendorId}`);
  } catch (error) {
    console.error("Error updating vendor:", error);
    return {
      errors: {},
      message:
        "Failed to update vendor: " +
        (error instanceof Error ? error.message : "Unknown error"),
    };
  }
}
