import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export default async function AdminVendorsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  // Verify user is authenticated and is admin
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  // Get user's profile to check role
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || profile.role !== "admin") {
    redirect("/store-dashboard"); // Redirect non-admins to store dashboard
  }

  return <>{children}</>;
}