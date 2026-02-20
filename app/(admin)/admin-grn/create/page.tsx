import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import AdminReceivePurchaseForm from "@/components/grn/AdminReceivePurchaseForm";
import { getGRNsForStore } from "@/app/actions/grn-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import AdminCreateGRNList from "./AdminCreateGRNList";

export default async function AdminCreateGRNPage() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) redirect("/login");

    const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

    if (!profile || profile.role !== "admin") {
        redirect("/");
    }

    // Fetch recent Admin GRNs
    const grnsResult = await getGRNsForStore(true, 'admin_only');
    let grns = grnsResult.success && grnsResult.grns ? grnsResult.grns : [];

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-8">
            <section>
                <AdminReceivePurchaseForm />
            </section>

            <AdminCreateGRNList initialGrns={grns} />
        </div>
    );
}
