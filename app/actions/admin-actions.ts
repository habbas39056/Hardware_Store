"use server";

import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";

// Initialize the Admin Client using the Service Role Key
// You MUST have SUPABASE_SERVICE_ROLE_KEY in your .env.local file
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

export async function createNewUser(formData: FormData) {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  const role = formData.get("role") as string;
  const storeId = formData.get("storeId") as string;

  // 1. Create User in Supabase Auth
  const { data: authData, error: authError } =
    await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // Auto-confirm email so they can login immediately
      user_metadata: { role },
    });

  if (authError) {
    return { success: false, error: authError.message };
  }

  if (!authData.user) {
    return { success: false, error: "User creation failed" };
  }

  // 2. Update the Profile in the 'public.profiles' table
  // The trigger usually creates the profile, but we need to set the store_id and role immediately
  const { error: profileError } = await supabaseAdmin
    .from("profiles")
    .update({
      role: role,
      store_id: storeId === "null" ? null : storeId,
    })
    .eq("id", authData.user.id);

  if (profileError) {
    return {
      success: false,
      error: "User created but profile update failed: " + profileError.message,
    };
  }

  revalidatePath("/admin-users");
  return { success: true, message: "User created successfully" };
}
