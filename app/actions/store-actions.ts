"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export async function createStore(formData: FormData) {
  const supabase = await createClient();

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
