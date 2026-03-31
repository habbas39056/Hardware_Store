import { createClient } from "@/lib/supabase/server";
import StoreLayoutClient from "./StoreLayoutClient";

export default async function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let isAdmin = false;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (profile?.role === "admin") {
        isAdmin = true;
      }
    }
  } catch (error) {
    console.error("Error in StoreLayout server component:", error);
    // Graceful fallback: isAdmin remains false, no crash on client
  }

  return <StoreLayoutClient isAdmin={isAdmin}>{children}</StoreLayoutClient>;
}
