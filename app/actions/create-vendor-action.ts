"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export type CreateVendorInput = {
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  balance?: number;
};

export type FormState = {
  errors?: {
    name?: string[];
    phone?: string[];
    email?: string[];
    address?: string[];
  };
  message?: string;
};

export async function createVendorAction(prevState: FormState | undefined, formData: FormData): Promise<FormState> {
  const supabase = await createClient();

  // Validate required fields
  const name = formData.get("name") as string;
  const phone = formData.get("phone") as string;
  const email = formData.get("email") as string;
  const address = formData.get("address") as string;
  const balanceStr = formData.get("balance") as string;

  // Validation
  const errors: FormState["errors"] = {};

  if (!name || typeof name !== "string" || name.trim().length === 0) {
    errors.name = ["Vendor name is required"];
  }

  if (Object.keys(errors).length > 0) {
    return {
      errors,
      message: "Failed to create vendor: Required fields are missing."
    };
  }

  // Get the current user to verify authorization
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (!user || userError) {
    return {
      errors: {},
      message: "User not authenticated"
    };
  }

  // Verify user is admin and get their store_id
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, store_id")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || profile.role !== "admin") {
    return {
      errors: {},
      message: "Unauthorized to create vendor - admin access required"
    };
  }

  try {
    // Parse balance if provided
    let balance: number | undefined;
    if (balanceStr && !isNaN(parseFloat(balanceStr))) {
      balance = parseFloat(balanceStr);
    }

    // Create the vendor
    const { data: newVendor, error: vendorError } = await supabase
      .from("vendors")
      .insert({
        store_id: profile.store_id,
        name: name.trim(),
        phone: phone || null,
        email: email || null,
        address: address || null,
        balance: balance || 0,
        total_paid: 0,
        total_received: 0
      })
      .select()
      .single();

    if (vendorError) {
      console.error("Error creating vendor:", vendorError);
      return {
        errors: {},
        message: `Failed to create vendor: ${vendorError.message}`
      };
    }

    // Revalidate the vendors page
    revalidatePath("/admin-vendors");

    // Return success
    return {
      errors: {},
      message: "Vendor created successfully!"
    };
  } catch (error) {
    console.error("Unexpected error creating vendor:", error);
    return {
      errors: {},
      message: `Unexpected error: ${error instanceof Error ? error.message : "An unknown error occurred"}`
    };
  }
}