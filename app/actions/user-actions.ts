"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export async function updateUserStore(formData: FormData) {
  const supabase = await createClient();

  const userId = formData.get("userId") as string;
  const storeId = formData.get("storeId") as string;
  const role = formData.get("role") as string; // 'admin' or 'store_user'
  const fullName = formData.get("fullName") as string; // 👈 Get the display name

  // Prepare the update object
  const updates: any = {
    store_id: storeId === "null" ? null : storeId,
    role: role,
  };

  // Only update full_name if it was provided in the form
  if (fullName !== null && fullName !== undefined) {
    updates.full_name = fullName;
  }

  // Update the profile in Supabase
  const { error } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", userId);

  if (error) throw new Error("Update failed: " + error.message);

  revalidatePath("/admin-users");
}
