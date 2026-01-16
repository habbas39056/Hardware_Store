"use client";

import { useState } from "react";
import { generatePOReceiptHTML, generateGRNReceiptHTML } from "@/lib/receipt-generator";
import { Button } from "@/components/ui/button";
import { Download, Loader2 } from "lucide-react";

interface DownloadReceiptButtonProps {
  id: string;
  type: "po" | "grn";
  children?: React.ReactNode;
}

export default function DownloadReceiptButton({ id, type, children }: DownloadReceiptButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleDownload = async () => {
    if (loading) return;

    setLoading(true);

    try {
      let htmlContent = "";

      if (type === "po") {
        htmlContent = await generatePOReceiptHTML(id);
      } else if (type === "grn") {
        htmlContent = await generateGRNReceiptHTML(id);
      }

      // Create a Blob with the HTML content
      const blob = new Blob([htmlContent], { type: "text/html" });
      const url = URL.createObjectURL(blob);

      // Create a temporary link and trigger download
      const a = document.createElement("a");
      a.href = url;
      a.download = `${type.toUpperCase()}_receipt_${id}.html`;
      document.body.appendChild(a);
      a.click();

      // Clean up
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        setLoading(false);
      }, 100);
    } catch (error) {
      console.error("Error generating receipt:", error);
      setLoading(false);
    }
  };

  // If children are provided, wrap them in a div with the click handler
  // This avoids the nested button issue
  if (children) {
    return (
      <div onClick={handleDownload} className={loading ? "opacity-50 pointer-events-none" : ""}>
        {children}
      </div>
    );
  }

  return (
    <Button onClick={handleDownload} disabled={loading}>
      {loading ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Generating...
        </>
      ) : (
        <>
          <Download className="mr-2 h-4 w-4" />
          Download Receipt
        </>
      )}
    </Button>
  );
}