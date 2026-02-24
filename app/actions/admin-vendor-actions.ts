"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { Vendor } from "@/types/supabase"; // Assuming these types exist

export type CreateVendorInput = {
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  balance?: number;
};

export type UpdateVendorInput = {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  balance?: number;
};

export async function getVendors() {
  const supabase = await createClient();

  // Get the current user to verify authorization (only admin can view vendors)
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (!user || userError) {
    throw new Error("User not authenticated");
  }

  // Verify user is admin and get their store_id
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, store_id")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || profile.role !== "admin") {
    throw new Error("Unauthorized to view vendors - admin access required");
  }

  // First, check if the vendors table exists
  const { error: tableCheckError } = await supabase
    .from("vendors")
    .select("id")
    .limit(1);

  if (tableCheckError && tableCheckError.message.includes("does not exist")) {
    // If the table doesn't exist, return empty array
    console.warn("Vendors table does not exist, returning empty array");
    return [];
  }

  // Try to select all fields first, if that fails, select only known fields
  let data;
  let error;

  ({ data, error } = await supabase
    .from("vendors")
    .select("*")
    .eq("store_id", profile.store_id)  // Filter by admin's store
    .order("created_at", { ascending: false }));

  if (error) {
    console.warn("Warning: Full vendor select failed, trying basic fields:", error);

    // If full select fails, try with basic fields only
    ({ data, error } = await supabase
      .from("vendors")
      .select("id, name, email, phone, balance, total_paid, total_received, created_at")
      .eq("store_id", profile.store_id)  // Filter by admin's store
      .order("created_at", { ascending: false }));

    if (error) {
      console.error("Error fetching vendors:", error);
      // If all attempts fail, return empty array instead of throwing error
      return [];
    }
  }

  return data as unknown as Vendor[];
}

export async function getVendorById(vendorId: string) {
  const supabase = await createClient();

  // Get the current user to verify authorization (only admin can view vendors)
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (!user || userError) {
    throw new Error("User not authenticated");
  }

  // Verify user is admin and get their store_id
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, store_id")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || profile.role !== "admin") {
    throw new Error("Unauthorized to view vendor - admin access required");
  }

  // First, check if the vendors table exists
  const { error: tableCheckError } = await supabase
    .from("vendors")
    .select("id")
    .limit(1);

  if (tableCheckError && tableCheckError.message.includes("does not exist")) {
    // If the table doesn't exist, throw an error
    console.warn("Vendors table does not exist");
    throw new Error("Vendors table does not exist");
  }

  // Try to select all fields first, if that fails, select only known fields
  let data;
  let error;

  ({ data, error } = await supabase
    .from("vendors")
    .select("*")
    .eq("id", vendorId)
    .eq("store_id", profile.store_id)  // Ensure vendor belongs to admin's store
    .single());

  if (error) {
    console.warn("Warning: Full vendor select failed, trying basic fields:", error);

    // If full select fails, try with basic fields only
    ({ data, error } = await supabase
      .from("vendors")
      .select("id, name, email, phone, balance, total_paid, total_received, created_at")
      .eq("id", vendorId)
      .eq("store_id", profile.store_id)  // Ensure vendor belongs to admin's store
      .single());

    if (error) {
      console.error("Error fetching vendor:", error);
      throw new Error("Failed to fetch vendor");
    }
  }

  return data as Vendor;
}

export async function createVendor(input: CreateVendorInput) {
  const supabase = await createClient();

  // First, check if the vendors table exists
  const { error: tableCheckError } = await supabase
    .from("vendors")
    .select("id")
    .limit(1);

  if (tableCheckError && tableCheckError.message.includes("does not exist")) {
    // If the table doesn't exist, we can't create a vendor
    console.warn("Vendors table does not exist");
    throw new Error("Vendors table does not exist");
  }

  // Get the current user to verify authorization (only admin can create vendors)
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (!user || userError) {
    throw new Error("User not authenticated");
  }

  // Verify user is admin and get their store_id
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, store_id")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || profile.role !== "admin") {
    throw new Error("Unauthorized to create vendor - admin access required");
  }

  // Validate required fields
  if (!input.name || typeof input.name !== 'string' || input.name.trim().length === 0) {
    throw new Error("Vendor name is required");
  }

  // Build the insert data carefully - include store_id
  const insertData: any = {
    store_id: profile.store_id,  // Add the store_id to associate with admin's store
    name: input.name.trim(),  // Trim whitespace
    balance: input.balance || 0,
    total_paid: 0,
    total_received: 0,
  };

  if (input.phone !== undefined) insertData.phone = input.phone;
  if (input.email !== undefined) insertData.email = input.email;
  if (input.address !== undefined) insertData.address = input.address;

  const { data, error } = await supabase
    .from("vendors")
    .insert(insertData)
    .select()
    .single();

  if (error) {
    console.error("Error creating vendor:", error);
    throw new Error(`Failed to create vendor: ${error.message}`);
  }

  revalidatePath("/admin-vendors"); // Revalidate vendor list page
  return data as Vendor;
}

export async function updateVendor(vendorId: string, input: UpdateVendorInput) {
  const supabase = await createClient();

  // First, check if the vendors table exists
  const { error: tableCheckError } = await supabase
    .from("vendors")
    .select("id")
    .limit(1);

  if (tableCheckError && tableCheckError.message.includes("does not exist")) {
    // If the table doesn't exist, we can't update the vendor
    console.warn("Vendors table does not exist");
    throw new Error("Vendors table does not exist");
  }

  // Get the current user to verify authorization (only admin can update vendors)
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (!user || userError) {
    throw new Error("User not authenticated");
  }

  // Verify user is admin and get their store_id
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, store_id")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || profile.role !== "admin") {
    throw new Error("Unauthorized to update vendor - admin access required");
  }

  // Get the vendor to ensure it belongs to the admin's store
  const { data: vendor, error: vendorError } = await supabase
    .from("vendors")
    .select("store_id")
    .eq("id", vendorId)
    .single();

  if (vendorError || !vendor) {
    throw new Error("Vendor not found");
  }

  if (vendor.store_id !== profile.store_id) {
    throw new Error("Unauthorized to update vendor - vendor does not belong to your store");
  }

  // Build update data carefully
  const updateData: any = {};

  if (input.name !== undefined) {
    if (typeof input.name === 'string' && input.name.trim().length > 0) {
      updateData.name = input.name.trim();  // Trim whitespace
    } else {
      throw new Error("Vendor name must be a non-empty string");
    }
  }
  if (input.phone !== undefined) updateData.phone = input.phone;
  if (input.email !== undefined) updateData.email = input.email;
  if (input.address !== undefined) updateData.address = input.address;
  if (input.balance !== undefined) updateData.balance = input.balance;

  if (Object.keys(updateData).length === 0) {
    // If there's nothing to update, just return the current vendor
    const { data: currentVendor } = await supabase
      .from("vendors")
      .select("*")
      .eq("id", vendorId)
      .single();

    revalidatePath(`/admin-vendors/${vendorId}`); // Revalidate vendor detail page
    revalidatePath("/admin-vendors"); // Revalidate vendor list page
    return currentVendor as Vendor;
  }

  const { data, error } = await supabase
    .from("vendors")
    .update(updateData)
    .eq("id", vendorId)
    .select()
    .single();

  if (error) {
    console.error("Error updating vendor:", error);
    throw new Error("Failed to update vendor");
  }

  revalidatePath(`/admin-vendors/${vendorId}`); // Revalidate vendor detail page
  revalidatePath("/admin-vendors"); // Revalidate vendor list page

  return data as Vendor;
}

export async function deleteVendor(vendorId: string) {
  const supabase = await createClient();

  // Get the current user to verify authorization (only admin can delete vendors)
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (!user || userError) {
    throw new Error("User not authenticated");
  }

  // Verify user is admin and get store_id
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, store_id")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || profile.role !== "admin") {
    throw new Error("Unauthorized to delete vendor - admin access required");
  }

  // Get the vendor to ensure it belongs to the admin's store
  const { data: vendor, error: vendorError } = await supabase
    .from("vendors")
    .select("store_id")
    .eq("id", vendorId)
    .single();

  if (vendorError || !vendor) {
    throw new Error("Vendor not found");
  }

  if (vendor.store_id !== profile.store_id) {
    throw new Error("Unauthorized to delete vendor - vendor does not belong to your store");
  }

  const { error } = await supabase
    .from("vendors")
    .delete()
    .eq("id", vendorId)
    .eq("store_id", profile.store_id); // Additional safety check

  if (error) {
    console.error("Error deleting vendor:", error);
    throw new Error("Failed to delete vendor");
  }

  revalidatePath("/admin-vendors"); // Revalidate vendor list page
  return { success: true };
}

export async function searchVendors(query: string) {
  const supabase = await createClient();

  // First, check if the vendors table exists
  const { error: tableCheckError } = await supabase
    .from("vendors")
    .select("id")
    .limit(1);

  if (tableCheckError && tableCheckError.message.includes("does not exist")) {
    // If the table doesn't exist, return empty array
    console.warn("Vendors table does not exist, returning empty search results");
    return [];
  }

  // Try to select all fields first, if that fails, select only known fields
  let selectFields = "*";
  let data;
  let error;

  // Attempt to fetch with all fields
  let queryBuilder = supabase
    .from("vendors")
    .select(selectFields);

  if (query) {
    queryBuilder = queryBuilder.or(`name.ilike.%${query}%,email.ilike.%${query}%,phone.ilike.%${query}%`);
  }

  ({ data, error } = await queryBuilder.order("created_at", { ascending: false }));

  if (error) {
    console.warn("Warning: Full vendor select failed, trying basic fields:", error);

    // If full select fails, try with basic fields only
    queryBuilder = supabase
      .from("vendors")
      .select("id, name, email, phone, balance, total_paid, total_received, created_at");

    if (query) {
      queryBuilder = queryBuilder.or(`name.ilike.%${query}%,email.ilike.%${query}%,phone.ilike.%${query}%`);
    }

    ({ data, error } = await queryBuilder.order("created_at", { ascending: false }));

    if (error) {
      console.error("Error searching vendors:", error);
      throw new Error("Failed to search vendors");
    }
  }

  return data as unknown as Vendor[];
}

export async function getVendorPOs(vendorId: string) {
  const supabase = await createClient();

  // First, check if the purchase_orders table exists
  const { error: tableCheckError } = await supabase
    .from("purchase_orders")
    .select("id")
    .limit(1);

  if (tableCheckError && tableCheckError.message.includes("does not exist")) {
    // If the table doesn't exist, return empty array
    console.warn("Purchase orders table does not exist, returning empty array");
    return [];
  }

  // Get the current user to verify authorization
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (!user || userError) {
    throw new Error("User not authenticated");
  }

  // Verify user is admin
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || profile.role !== "admin") {
    throw new Error("Unauthorized to view POs - admin access required");
  }

  // Get purchase orders for this vendor
  let poData: any[] = [];
  let poError;

  const result = await supabase
    .from("purchase_orders")
    .select(`
      id,
      po_number,
      total_amount,
      status,
      created_at,
      vendor_name,
      store_id
    `)
    .eq("vendor_id", vendorId)
    .order("created_at", { ascending: false });

  poData = result.data || [];
  poError = result.error;

  if (poError) {
    console.warn("Warning: PO fetch by vendor_id failed:", poError);

    // If vendor_id approach fails, try to find POs by vendor name
    const { data: vendor, error: vendorError } = await supabase
      .from("vendors")
      .select("name")
      .eq("id", vendorId)
      .single();

    if (vendor && !vendorError) {
      const nameResult = await supabase
        .from("purchase_orders")
        .select(`
          id,
          po_number,
          total_amount,
          status,
          created_at,
          vendor_name,
          store_id
        `)
        .ilike("vendor_name", `%${vendor.name}%`)  // Using ilike for case-insensitive partial match
        .order("created_at", { ascending: false });

      poData = nameResult.data || [];
      poError = nameResult.error;

      if (poError) {
        console.error("Error fetching POs by vendor name:", poError);
        return []; // Return empty array if both methods fail
      }
    } else {
      return []; // Return empty array if we can't get vendor name
    }
  }

  return poData;
}

export async function getVendorGRNs(vendorId: string) {
  const supabase = await createClient();

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (!user || userError) throw new Error("User not authenticated");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || profile.role !== "admin") {
    throw new Error("Unauthorized - admin access required");
  }

  // Query grn_items where vendor_id matches, joining with grns for GRN details
  const { data, error } = await supabase
    .from("grn_items")
    .select(`
      id,
      product_name,
      received_qty,
      vendor_price,
      payment_due_date,
      is_extra,
      created_at,
      grns (
        id,
        rp_number,
        received_date,
        created_at
      )
    `)
    .eq("vendor_id", vendorId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching vendor GRNs:", error);
    return [];
  }

  return data || [];
}