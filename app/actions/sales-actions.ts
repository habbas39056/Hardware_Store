"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

type CartItem = {
  product_id: string;
  qty: number;
  price: number;
};

export async function processSale(
  storeId: string,
  cart: CartItem[],
  total: number
) {
  const supabase = await createClient();

  // 1. Create the Main Sale Record
  const { data: sale, error: saleError } = await supabase
    .from("sales")
    .insert({
      store_id: storeId,
      total_amount: total,
    })
    .select()
    .single();

  if (saleError) throw new Error("Failed to create sale: " + saleError.message);

  // 2. Prepare Sale Items Data
  const saleItems = cart.map((item) => ({
    sale_id: sale.id,
    product_id: item.product_id,
    quantity: item.qty,
    unit_price: item.price,
  }));

  // 3. Insert Sale Items
  const { error: itemsError } = await supabase
    .from("sale_items")
    .insert(saleItems);

  if (itemsError) throw new Error("Failed to create sale items");

  // 4. DECREASE STOCK for each product
  for (const item of cart) {
    // We fetch the current stock first (simple approach)
    // Ideally this should be a database function (RPC) for safety,
    // but this works for now.
    const { error: stockError } = await supabase.rpc("decrement_stock", {
      p_id: item.product_id,
      qty: item.qty,
    });

    // If you haven't created the RPC function yet, we can do it manually:
    /*
    const { data: product } = await supabase.from('products').select('current_stock').eq('id', item.product_id).single()
    await supabase.from('products').update({ current_stock: product.current_stock - item.qty }).eq('id', item.product_id)
    */
  }

  revalidatePath("/store-sales");
  revalidatePath("/store-inventory");
  return { success: true, saleId: sale.id };
}
