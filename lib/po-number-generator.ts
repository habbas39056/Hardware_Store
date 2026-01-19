"use server";

import { createClient } from "./supabase/server";

/**
 * Generates a PO number in the format: N[DD/MM/YYYY]
 * Where N is an incremental number for the current date (starting from 1)
 */
export async function generatePONumber(): Promise<string> {
  const supabase = await createClient();

  // Get today's date in DD/MM/YYYY format using a specific timezone for consistency
  // Use the business location timezone to ensure consistency across environments
  const now = new Date();
  // Format date using a specific timezone (replace with your business timezone)
  // For example: 'Asia/Karachi', 'America/New_York', 'Europe/London', etc.
  const options: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Karachi' // Set to your business location timezone
  };
  const dateStr = now.toLocaleDateString('en-GB', options);

  // Query the database to find the highest PO number for today
  // We need to find POs that match today's date pattern like "X[DD/MM/YYYY]"
  const { data, error } = await supabase
    .from("purchase_orders")
    .select("po_number")
    .ilike("po_number", `%[${dateStr}]`)
    .order("po_number", { ascending: false })
    .limit(1);

  if (error) {
    console.error("Error fetching PO numbers:", error);
    throw error;
  }

  let nextNumber = 1;
  if (data && data.length > 0) {
    // Extract the number from the last PO number
    const lastPONumber = data[0].po_number;
    if (lastPONumber) {
      // Extract the number before the bracket, e.g., from "5[16/01/2026]" extract "5"
      const match = lastPONumber.match(/^(\d+)\[/);
      if (match) {
        const lastNumber = parseInt(match[1]);
        nextNumber = lastNumber + 1;
      }
    }
  }

  return `${nextNumber}[${dateStr}]`;
}