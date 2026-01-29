"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { Vendor, VendorPayment } from "@/types/supabase"; // Assuming these types exist

export type CreateVendorInput = {
  store_id: string;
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

export type CreateVendorPaymentInput = {
  vendor_id: string;
  store_id: string;
  amount: number;
  payment_type?: string;
  description?: string;
  payment_date?: string;
};

export async function getVendors(storeId: string) {
  const supabase = await createClient();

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
    .eq("store_id", storeId)
    .order("created_at", { ascending: false }));

  if (error) {
    console.warn("Warning: Full vendor select failed, trying basic fields:", error);

    // If full select fails, try with basic fields only
    ({ data, error } = await supabase
      .from("vendors")
      .select("id, store_id, name, email, phone, balance, total_paid, total_received, created_at")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false }));

    if (error) {
      console.error("Error fetching vendors:", error);
      // If all attempts fail, return empty array instead of throwing error
      return [];
    }
  }

  return data as Vendor[];
}

export async function getVendorById(vendorId: string) {
  const supabase = await createClient();

  console.log("Attempting to fetch vendor with ID:", vendorId);

  // First, check if the vendors table exists
  const { error: tableCheckError } = await supabase
    .from("vendors")
    .select("id")
    .limit(1);

  if (tableCheckError && tableCheckError.message?.includes("does not exist")) {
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
    .single());

  console.log("First query result - data:", data, "error:", error);

  if (error) {
    console.warn("Warning: Full vendor select failed, trying basic fields:", error);

    // If full select fails, try with basic fields only
    ({ data, error } = await supabase
      .from("vendors")
      .select("id, store_id, name, email, phone, balance, total_paid, total_received, created_at")
      .eq("id", vendorId)
      .single());

    console.log("Second query result - data:", data, "error:", error);

    if (error) {
      console.error("Error fetching vendor:", error);
      console.error("Error details - message:", error?.message, "code:", error?.code, "details:", error?.details, "hint:", error?.hint);

      // Check if the error is due to RLS policy (permission denied) vs. vendor not existing
      if (error.code === '42501') { // Permission denied error code
        throw new Error(`Permission denied: Cannot access vendor with ID ${vendorId}. This may be due to store access restrictions.`);
      } else if (error.code === 'PGRST116') { // Row not found
        throw new Error(`Vendor with ID ${vendorId} does not exist.`);
      } else {
        throw new Error(`Failed to fetch vendor: ${error?.message || 'Unknown error'}`);
      }
    }
  }

  console.log("Successfully fetched vendor:", data);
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

  if (profileError) {
    throw new Error("Failed to get user profile");
  }

  // Check if user is authorized to create vendor for this store
  if (profile.role !== "admin" && profile.store_id !== input.store_id) {
    throw new Error("Unauthorized to create vendor for this store");
  }

  // Build the insert data carefully
  const insertData: any = {
    store_id: input.store_id,
    name: input.name,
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

  revalidatePath("/vendors"); // Revalidate vendor list page
  return data as Vendor;
}

export async function createVendorFromFormData(prevState: any, formData: FormData) {
  const supabase = await createClient();

  // Get the current user to verify authorization
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (!user || userError) {
    return {
      errors: {},
      message: "User not authenticated"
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
      message: "Failed to get user profile"
    };
  }

  const name = formData.get("name") as string;
  const phone = formData.get("phone") as string;
  const email = formData.get("email") as string;
  const address = formData.get("address") as string;
  const balanceStr = formData.get("balance") as string;
  const balance = balanceStr ? parseFloat(balanceStr) : 0;

  // Validate required fields
  const errors: any = {};

  if (!name || name.trim().length === 0) {
    errors.name = ["Vendor name is required"];
  }

  if (Object.keys(errors).length > 0) {
    return {
      errors,
      message: "Failed to create vendor."
    };
  }

  try {
    const vendorInput: CreateVendorInput = {
      store_id: profile.store_id,
      name: name.trim(),
      phone: phone || undefined,
      email: email || undefined,
      address: address || undefined,
      balance: balance || 0
    };

    await createVendor(vendorInput);

    return {
      errors: {},
      message: "Vendor created successfully!"
    };
  } catch (error) {
    console.error("Error creating vendor:", error);
    return {
      errors: {},
      message: "Failed to create vendor: " + (error instanceof Error ? error.message : "Unknown error")
    };
  }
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

  // Get the current user to verify authorization
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (!user || userError) {
    throw new Error("User not authenticated");
  }

  // Get the vendor to verify store access
  const { data: vendor, error: vendorError } = await supabase
    .from("vendors")
    .select("store_id")
    .eq("id", vendorId)
    .single();

  if (vendorError) {
    throw new Error("Failed to fetch vendor for verification");
  }

  // Verify user has access to the store
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("store_id, role")
    .eq("id", user.id)
    .single();

  if (profileError) {
    throw new Error("Failed to get user profile");
  }

  // Check if user is authorized to update vendor for this store
  if (profile.role !== "admin" && profile.store_id !== vendor.store_id) {
    throw new Error("Unauthorized to update vendor for this store");
  }

  // Build update data carefully
  const updateData: any = {};

  if (input.name !== undefined) updateData.name = input.name;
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

    revalidatePath(`/vendors/${vendorId}`); // Revalidate vendor detail page
    revalidatePath("/vendors"); // Revalidate vendor list page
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

  revalidatePath(`/vendors/${vendorId}`); // Revalidate vendor detail page
  revalidatePath("/vendors"); // Revalidate vendor list page

  return data as Vendor;
}

export async function deleteVendor(vendorId: string) {
  const supabase = await createClient();

  // Get the current user to verify authorization
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (!user || userError) {
    throw new Error("User not authenticated");
  }

  // Get the vendor to verify store access
  const { data: vendor, error: vendorError } = await supabase
    .from("vendors")
    .select("store_id")
    .eq("id", vendorId)
    .single();

  if (vendorError) {
    throw new Error("Failed to fetch vendor for verification");
  }

  // Verify user has access to the store
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("store_id, role")
    .eq("id", user.id)
    .single();

  if (profileError) {
    throw new Error("Failed to get user profile");
  }

  // Check if user is authorized to delete vendor for this store
  if (profile.role !== "admin" && profile.store_id !== vendor.store_id) {
    throw new Error("Unauthorized to delete vendor for this store");
  }

  const { error } = await supabase
    .from("vendors")
    .delete()
    .eq("id", vendorId);

  if (error) {
    console.error("Error deleting vendor:", error);
    throw new Error("Failed to delete vendor");
  }

  revalidatePath("/vendors"); // Revalidate vendor list page
  return { success: true };
}

export async function searchVendors(storeId: string, query: string) {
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
  let data: any;
  let error;

  // Attempt to fetch with all fields
  try {
    let queryBuilder = supabase
      .from("vendors")
      .select("*")
      .eq("store_id", storeId);

    if (query) {
      queryBuilder = queryBuilder.or(`name.ilike.%${query}%,email.ilike.%${query}%,phone.ilike.%${query}%`);
    }

    ({ data, error } = await queryBuilder.order("created_at", { ascending: false }));

    if (error) {
      throw error; // Throw to trigger catch block
    }
  } catch (err) {
    console.warn("Warning: Full vendor select failed, trying basic fields:", err);

    // If full select fails, try with basic fields only
    let queryBuilder = supabase
      .from("vendors")
      .select("id, store_id, name, email, phone, balance, total_paid, total_received, created_at")
      .eq("store_id", storeId);

    if (query) {
      queryBuilder = queryBuilder.or(`name.ilike.%${query}%,email.ilike.%${query}%,phone.ilike.%${query}%`);
    }

    ({ data, error } = await queryBuilder.order("created_at", { ascending: false }));

    if (error) {
      console.error("Error searching vendors:", error);
      throw new Error("Failed to search vendors");
    }
  }

  return data as Vendor[];
}

export async function getVendorPayments(vendorId: string) {
  const supabase = await createClient();

  // First, check if the vendor_payments table exists
  const { error: tableCheckError } = await supabase
    .from("vendor_payments")
    .select("id")
    .limit(1);

  if (tableCheckError && tableCheckError.message.includes("does not exist")) {
    // If the table doesn't exist, return empty array
    console.warn("Vendor payments table does not exist, returning empty array");
    return [];
  }

  // Get the current user to verify authorization
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (!user || userError) {
    throw new Error("User not authenticated");
  }

  // Get the vendor to verify store access
  const { data: vendor, error: vendorError } = await supabase
    .from("vendors")
    .select("store_id")
    .eq("id", vendorId)
    .single();

  if (vendorError) {
    throw new Error("Failed to fetch vendor for verification");
  }

  // Verify user has access to the store
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("store_id, role")
    .eq("id", user.id)
    .single();

  if (profileError) {
    throw new Error("Failed to get user profile");
  }

  // Check if user is authorized to view vendor payments for this store
  if (profile.role !== "admin" && profile.store_id !== vendor.store_id) {
    throw new Error("Unauthorized to view vendor payments for this store");
  }

  // Get payments for this vendor
  let paymentsData: any[] | null = [];
  let paymentsError;

  ({ data: paymentsData, error: paymentsError } = await supabase
    .from("vendor_payments")
    .select("*")
    .eq("vendor_id", vendorId)
    .order("payment_date", { ascending: false }));

  if (paymentsError) {
    console.warn("Warning: Vendor payments fetch failed:", paymentsError);
    return []; // Return empty array if payments fetch fails
  }

  return (paymentsData || []) as VendorPayment[];
}

export async function createVendorPayment(input: CreateVendorPaymentInput) {
  const supabase = await createClient();

  // First, check if the vendor_payments table exists
  const { error: tableCheckError } = await supabase
    .from("vendor_payments")
    .select("id")
    .limit(1);

  if (tableCheckError && tableCheckError.message.includes("does not exist")) {
    // If the table doesn't exist, we can't create a vendor payment
    console.warn("Vendor payments table does not exist");
    throw new Error("Vendor payments table does not exist");
  }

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

  if (profileError) {
    throw new Error("Failed to get user profile");
  }

  // Check if user is authorized to create vendor payment for this store
  if (profile.role !== "admin" && profile.store_id !== input.store_id) {
    throw new Error("Unauthorized to create vendor payment for this store");
  }

  // Verify the vendor exists and belongs to the store
  const { data: vendor, error: vendorError } = await supabase
    .from("vendors")
    .select("id, balance, total_paid, total_received")
    .eq("id", input.vendor_id)
    .eq("store_id", input.store_id)
    .single();

  if (vendorError || !vendor) {
    throw new Error("Vendor not found or doesn't belong to this store");
  }

  // Build the insert data
  const insertData: any = {
    vendor_id: input.vendor_id,
    store_id: input.store_id,
    amount: input.amount,
    payment_type: input.payment_type || 'payment',
    description: input.description || '',
    payment_date: input.payment_date || new Date().toISOString(),
  };

  const { data: paymentData, error: paymentError } = await supabase
    .from("vendor_payments")
    .insert(insertData)
    .select()
    .single();

  if (paymentError) {
    console.error("Error creating vendor payment:", paymentError);
    throw new Error(`Failed to create vendor payment: ${paymentError.message}`);
  }

  // Update the vendor's balance based on the payment
  // If it's a payment to vendor (positive amount), decrease the balance (we owe less)
  // If it's a refund from vendor (negative amount), increase the balance (we owe more)
  const newBalance = (vendor.balance || 0) - input.amount; // Subtract payment amount from balance

  const { error: balanceError } = await supabase
    .from("vendors")
    .update({
      balance: newBalance,
      total_paid: input.amount > 0 ? (vendor.total_paid || 0) + input.amount : vendor.total_paid,
      total_received: input.amount < 0 ? (vendor.total_received || 0) + Math.abs(input.amount) : vendor.total_received
    })
    .eq("id", input.vendor_id);

  if (balanceError) {
    console.error("Error updating vendor balance:", balanceError);
    // We'll still return the payment record, but log the error
  }

  revalidatePath(`/vendors/${input.vendor_id}`); // Revalidate vendor detail page
  revalidatePath("/vendors"); // Revalidate vendor list page

  return paymentData as VendorPayment;
}

export async function createVendorPaymentFromFormData(prevState: any, formData: FormData) {
  const supabase = await createClient();

  // Get the current user to verify authorization
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (!user || userError) {
    return {
      errors: {},
      message: "User not authenticated"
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
      message: "Failed to get user profile"
    };
  }

  const vendorId = formData.get("vendor_id") as string;
  const amountStr = formData.get("amount") as string;
  const paymentType = formData.get("payment_type") as string;
  const description = formData.get("description") as string;

  // Validate required fields
  const errors: any = {};

  if (!vendorId) {
    errors.vendorId = ["Vendor ID is required"];
  }

  if (!amountStr) {
    errors.amount = ["Amount is required"];
  } else if (isNaN(parseFloat(amountStr))) {
    errors.amount = ["Amount must be a valid number"];
  }

  if (Object.keys(errors).length > 0) {
    return {
      errors,
      message: "Failed to add payment."
    };
  }

  try {
    const amount = parseFloat(amountStr);

    const paymentInput: CreateVendorPaymentInput = {
      vendor_id: vendorId,
      store_id: profile.store_id,
      amount: amount,
      payment_type: paymentType,
      description: description || undefined,
      payment_date: new Date().toISOString()
    };

    await createVendorPayment(paymentInput);

    return {
      errors: {},
      message: "Payment added successfully!"
    };
  } catch (error) {
    console.error("Error adding vendor payment:", error);
    return {
      errors: {},
      message: "Failed to add payment: " + (error instanceof Error ? error.message : "Unknown error")
    };
  }
}