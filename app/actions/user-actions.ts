"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export async function updateUserStore(formData: FormData) {
  const supabase = await createClient();

  const userId = formData.get("userId") as string;
  const storeId = formData.get("storeId") as string;
  const role = formData.get("role") as string; // 'admin' or 'store_user'

  // Update the profile
  const { error } = await supabase
    .from("profiles")
    .update({
      store_id: storeId === "null" ? null : storeId,
      role: role,
    })
    .eq("id", userId);

  if (error) throw new Error("Update failed: " + error.message);

  revalidatePath("/admin-users");
}
