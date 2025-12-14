"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

// --- 1. ADMIN ACTION: Update Status (Approve/Reject) ---
export async function updatePOStatus(formData: FormData) {
  const supabase = await createClient();
  const poId = formData.get("poId");
  const status = formData.get("status");

  const { error } = await supabase
    .from("purchase_orders")
    .update({ status })
    .eq("id", poId);

  if (error) {
    console.error("Error updating PO:", error);
    return;
  }

  revalidatePath("/admin/pos"); // Refresh the admin list
}

// --- 2. STORE ACTION: Create New Request (Auto-detect Store) ---
export async function createPO(formData: FormData) {
  const supabase = await createClient();

  // 1. Get the current logged-in User
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "You must be logged in to create a request." };
  }

  // 2. Find which Store this user is approved for
  // Note: If you get "infinite recursion" error here, you must fix your RLS policies in Supabase SQL Editor.
  const { data: userProfile, error: profileError } = await supabase
    .from("profiles")
    .select("store_id")
    .eq("id", user.id) // Matches auth.uid() to the profile id
    .single();

  if (profileError || !userProfile?.store_id) {
    console.error("Profile Error:", profileError);
    return {
      error: "No approved store found for your account. Please contact admin.",
    };
  }

  const storeId = userProfile.store_id;

  // 3. Parse Items from Form
  const items: { product_name: string; quantity: number }[] = [];
  const rawData = Object.fromEntries(formData.entries());

  Object.keys(rawData).forEach((key) => {
    // Look for inputs named item_name_0, item_qty_0, etc.
    if (key.startsWith("item_name_")) {
      const index = key.split("_")[2];
      const name = rawData[`item_name_${index}`] as string;
      const qty = rawData[`item_qty_${index}`] as string;

      if (name && qty) {
        items.push({ product_name: name, quantity: parseInt(qty, 10) });
      }
    }
  });

  if (items.length === 0) {
    return { error: "Please add at least one item." };
  }

  // 4. Create the Parent Purchase Order
  const { data: po, error: poError } = await supabase
    .from("purchase_orders")
    .insert({
      store_id: storeId,
      status: "pending",
    })
    .select()
    .single();

  if (poError) {
    console.error("Supabase PO Error:", poError.message);
    return { error: "Failed to create order." };
  }

  // 5. Add Child Items to the PO
  const poItems = items.map((item) => ({
    po_id: po.id,
    product_name: item.product_name,
    quantity: item.quantity,
  }));

  const { error: itemsError } = await supabase.from("po_items").insert(poItems);

  if (itemsError) {
    return { error: "Created PO but failed to add items." };
  }

  // 6. Success & Redirect
  revalidatePath("/store/pos");
  redirect("/store/pos");
}
