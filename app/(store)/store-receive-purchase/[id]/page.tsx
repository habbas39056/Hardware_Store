import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import NewReceivePurchaseForm from "@/components/grn/NewReceivePurchaseForm";

export default async function ReceivePurchaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: poId } = await params;

  // Validate PO ID format if needed
  if (!poId) {
    redirect("/store-receive-purchase");
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl text-black">Receive Purchase Order</CardTitle>
          <p className="text-black">
            Create a Goods Received Note (GRN) for PO: {poId}
          </p>
        </CardHeader>
        <CardContent>
          <NewReceivePurchaseForm
            initialPoId={poId}
          />
        </CardContent>
      </Card>
    </div>
  );
}