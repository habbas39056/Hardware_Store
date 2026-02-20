import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { GRN, GRNItem } from "@/types/supabase";
import Link from "next/link";
import {
  Eye,
  Edit,
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  User,
  Store,
  Calendar,
  Package,
  Truck,
  Image,
  Plus,
  Minus,
  Download,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getGRNsForStore } from "@/app/actions/grn-actions";
import AdminGRNList from "./AdminGRNList";

// Define interfaces to match the query result
interface GRNItemWithProduct extends GRNItem {
  product_image_url?: string | null;
}

interface GRNWithDetails extends GRN {
  grn_items: GRNItemWithProduct[];
  purchase_orders: {
    id: string;
    created_at: string;
    admin_note?: string;
  };
  profiles: {
    full_name: string | null;
  } | null;
}

export default async function AdminGRNPage() {
  const supabase = await createClient();

  // 1. Auth Check
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "admin") {
    redirect("/");
  }

  // 2. Fetch GRNs for store view (Monitoring Store GRNs)
  const result = await getGRNsForStore(true, 'store_only');

  if (!result.success) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="text-red-600">Error Loading GRNs</CardTitle>
          </CardHeader>
          <CardContent>
            <p>{result.error}</p>
            <Button asChild className="mt-4">
              <Link href="/admin-grn">Retry</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  let grns: GRNWithDetails[] = result.grns || [];

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <AdminGRNList initialGrns={grns} />
    </div>
  );
}
