import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { getGRNsForStore } from "@/app/actions/grn-actions";
import NewReceivePurchaseForm from "@/components/grn/NewReceivePurchaseForm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PackageCheck, Calendar, Eye } from "lucide-react";
import StoreGRNList from "./StoreGRNList";

export default async function StoreReceivePurchasePage() {
  const supabase = await createClient();

  // 1. Auth Check
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, store_id")
    .eq("id", user.id)
    .single();

  if (!profile || (profile.role !== "store_user" && profile.role !== "admin")) {
    redirect("/");
  }

  // Fetch recent GRNs for display (Store Only)
  const grnsResult = await getGRNsForStore(false, 'store_only');
  let grns = grnsResult.success && grnsResult.grns ? grnsResult.grns : [];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8">

      {/* 1. New GRN Creation Form (Item Centric) */}
      <section>
        <NewReceivePurchaseForm />
      </section>

      {/* 2. Recent GRNs History (Client-Side component for instant search) */}
      <StoreGRNList initialGrns={grns} />
    </div>
  );
}
