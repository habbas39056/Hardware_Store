import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export default async function VendorsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  // Verify user is authenticated
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  return <>{children}</>;
}