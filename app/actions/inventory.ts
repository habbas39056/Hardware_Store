"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export async function addProduct(formData: FormData) {
  const supabase = await createClient();

  // 1. Get User & Store ID
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data: profile } = await supabase
    .from("profiles")
    .select("store_id")
    .eq("id", user.id)
    .single();

  if (!profile?.store_id) throw new Error("No store linked to user");

  // 2. Extract Data
  const name = formData.get("name") as string;
  const price = formData.get("price") as string;
  const stock = formData.get("stock") as string;
  const imageFile = formData.get("image") as File;

  // 3. Upload Image (If exists)
  let imageUrl = null;
  if (imageFile && imageFile.size > 0) {
    const fileExt = imageFile.name.split(".").pop();
    const filePath = `${profile.store_id}/${Date.now()}.${fileExt}`;

    // Make sure you created a bucket named 'product-images' in Supabase!
    const { error: uploadError } = await supabase.storage
      .from("product-images")
      .upload(filePath, imageFile);

    if (uploadError)
      throw new Error("Image upload failed: " + uploadError.message);

    // Get Public URL
    const {
      data: { publicUrl },
    } = supabase.storage.from("product-images").getPublicUrl(filePath);

    imageUrl = publicUrl;
  }

  // 4. Insert into DB
  const { error: dbError } = await supabase.from("products").insert({
    store_id: profile.store_id,
    name,
    selling_price: parseFloat(price),
    current_stock: parseInt(stock),
    image_url: imageUrl,
  });

  if (dbError) throw new Error("Database insert failed: " + dbError.message);

  redirect("/store-inventory");
}
