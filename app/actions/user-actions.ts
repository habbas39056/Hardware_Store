"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export async function updateUserStore(formData: FormData) {
  const supabase = await createClient();

  const userId = formData.get("userId") as string;
  const storeId = formData.get("storeId") as string;
  const role = formData.get("role") as string; // 'admin' or 'store_user'
  const fullName = formData.get("fullName") as string; // 👈 Get the display name
  const warehouseCapacityStr = formData.get("warehouseCapacity") as string;
  const warehouseCapacity = warehouseCapacityStr ? parseInt(warehouseCapacityStr) : null;

  // Prepare the update object
  const updates: any = {
    store_id: storeId === "null" ? null : storeId,
    role: role,
  };

  // Only update full_name if it was provided in the form
  if (fullName !== null && fullName !== undefined) {
    updates.full_name = fullName;
  }

  // Only update warehouse_capacity if it's a warehouse user and capacity is provided
  if (role === "warehouse" && warehouseCapacity !== null && !isNaN(warehouseCapacity)) {
    updates.warehouse_capacity = warehouseCapacity;
  } else if (role !== "warehouse") {
    // If the user is no longer a warehouse user, remove the capacity
    updates.warehouse_capacity = null;
  }

  // Update the profile in Supabase
  const { error } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", userId);

  if (error) throw new Error("Update failed: " + error.message);

  revalidatePath("/admin-users");
}
