import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function StoreAdvanceSalesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Get user's profile to check authorization
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, store_id")
    .eq("id", user.id)
    .single();

  if (!profile) {
    redirect("/login");
  }

  // For store users, they can only access their own store data
  // Admins can access all stores
  if (profile.role !== "admin" && !profile.store_id) {
    redirect("/login");
  }

  return children;
}