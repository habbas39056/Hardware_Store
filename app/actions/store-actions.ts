"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export async function createStore(formData: FormData) {
  const supabase = await createClient();

  // Get the current user to verify they're an admin
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    throw new Error("User not authenticated");
  }

  // Get user's profile to check role
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profileError) {
    throw new Error("Failed to get user profile: " + profileError.message);
  }

  // Only admins can create stores
  if (profile.role !== 'admin') {
    throw new Error("Unauthorized: Only admins can create stores");
  }

  const name = formData.get("name") as string;
  const location = formData.get("location") as string;

  if (!name) return;

  const { error } = await supabase.from("stores").insert({ name, location });

  if (error) {
    throw new Error("Failed to create store: " + error.message);
  }

  // Refresh the page so the new store shows up immediately
  revalidatePath("/admin-stores");
}

export async function createAdminStore() {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    throw new Error("User not authenticated");
  }

  // Get user's profile to check role
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, store_id")
    .eq("id", user.id)
    .single();

  if (profileError) {
    throw new Error("Failed to get user profile: " + profileError.message);
  }

  // Only admins can create their own admin store
  if (profile.role !== 'admin') {
    throw new Error("Unauthorized: Only admins can create an admin store");
  }

  // Check if the admin already has a store assigned (might be an existing store)
  if (profile.store_id) {
    return { success: true, storeId: profile.store_id, message: "Admin already has a store assigned" };
  }

  // Create a dedicated admin store
  const adminStoreName = `Admin Store - ${user.email || 'System Admin'}`;

  const { data: newStore, error } = await supabase
    .from("stores")
    .insert({
      name: adminStoreName,
      location: "System Admin Store"
    })
    .select("id")
    .single();

  if (error) {
    throw new Error("Failed to create admin store: " + error.message);
  }

  // Update the admin's profile to assign them to their own store
  const { error: profileUpdateError } = await supabase
    .from("profiles")
    .update({ store_id: newStore.id })
    .eq("id", user.id);

  if (profileUpdateError) {
    throw new Error("Failed to assign admin to their store: " + profileUpdateError.message);
  }

  revalidatePath("/admin-stores");
  revalidatePath("/store-sales");

  return { success: true, storeId: newStore.id, message: "Admin store created successfully" };
}
