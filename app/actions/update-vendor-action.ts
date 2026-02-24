import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export async function updateVendorAction(prevState: any, formData: FormData) {
  "use server";

  const supabase = await createClient();

  // Get the current user to verify authorization (only admin can update vendors)
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (!user || userError) {
    return {
      errors: {},
      message: "User not authenticated"
    };
  }

  // Verify user is admin
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || profile.role !== "admin") {
    return {
      errors: {},
      message: "Unauthorized to update vendor - admin access required"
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
      message: "Validation failed"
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

    const { error } = await supabase
      .from("vendors")
      .update(updateData)
      .eq("id", vendorId);

    if (error) {
      throw new Error(error.message);
    }

    // Revalidate the vendor page
    revalidatePath(`/admin-vendors/${vendorId}`);

    // Redirect to the vendor page after successful update
    redirect(`/admin-vendors/${vendorId}`);
  } catch (error) {
    console.error("Error updating vendor:", error);
    return {
      errors: {},
      message: "Failed to update vendor: " + (error instanceof Error ? error.message : "Unknown error")
    };
  }
}