"use server";

import { createClient } from "./supabase/server";

/**
 * Generates a GRN number in the format: N[DD/MM/YYYY]
 * Where N is an incremental number for the current date (starting from 1), scoped to the store_id and whether it is an admin GRN.
 */
export async function generateGRNNumber(storeId: string | null, isAdminGRN: boolean = false): Promise<string> {
    const supabase = await createClient();

    // Get today's date in DD/MM/YYYY format using the business location timezone
    const now = new Date();
    const options: Intl.DateTimeFormatOptions = {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: 'Asia/Karachi' // Keep consistent with PO numbering timezone
    };
    const dateStr = now.toLocaleDateString('en-GB', options);

    // Query the database to find the highest GRN number for today per store
    let query = supabase
        .from("grns")
        .select("rp_number")
        .ilike("rp_number", `%[${dateStr}]`)
        .order("rp_number", { ascending: false })
        .limit(1);

    if (storeId) {
        query = query.eq("store_id", storeId);
    } else {
        query = query.is("store_id", null);
    }

    query = query.eq("is_admin_grn", isAdminGRN);

    const { data, error } = await query;

    if (error) {
        console.error("Error fetching GRN numbers:", error);
        throw error;
    }

    let nextNumber = 1;
    if (data && data.length > 0) {
        const lastGRNNumber = data[0].rp_number;
        if (lastGRNNumber) {
            // Extract the number before the bracket, e.g., from "5[16/01/2026]" extract "5"
            const match = lastGRNNumber.match(/^(\d+)\[/);
            if (match) {
                const lastNumber = parseInt(match[1]);
                nextNumber = lastNumber + 1;
            }
        }
    }

    return `${nextNumber}[${dateStr}]`;
}
