"use server";

import { createClient } from "@/lib/supabase/server";
import { ServerActionResponse } from "@/types/supabase";

export async function addProduct(formData: FormData): Promise<ServerActionResponse> {
  try {
    const supabase = await createClient();

    // 1. Get User & Store ID
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: "Not authenticated" };
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("store_id")
      .eq("id", user.id)
      .single();

    if (profileError || !profile?.store_id) {
      return { success: false, error: "No store linked to user" };
    }

    // 2. Extract Data
    const name = formData.get("name") as string;
    const price = formData.get("price") as string;
    const stock = formData.get("stock") as string;
    const sku = formData.get("sku") as string;
    const costPrice = formData.get("cost_price") as string;
    const frontImageFile = formData.get("front_image") as File | null;
    const backImageFile = formData.get("back_image") as File | null;

    // 3. Upload Images (If they exist)
    let frontImageUrl: string | null = null;
    let backImageUrl: string | null = null;

    // Upload front image if provided
    if (frontImageFile && frontImageFile.size > 0) {
      const fileExt = frontImageFile.name.split(".").pop();
      const filePath = `${Date.now()}_front.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(filePath, frontImageFile);

      if (uploadError) {
        return { success: false, error: "Front image upload failed: " + uploadError.message };
      }

      // Get Public URL
      const {
        data: { publicUrl },
      } = supabase.storage.from("product-images").getPublicUrl(filePath);

      frontImageUrl = publicUrl;
    }

    // Upload back image if provided
    if (backImageFile && backImageFile.size > 0) {
      const fileExt = backImageFile.name.split(".").pop();
      const filePath = `${Date.now()}_back.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(filePath, backImageFile);

      if (uploadError) {
        return { success: false, error: "Back image upload failed: " + uploadError.message };
      }

      // Get Public URL
      const {
        data: { publicUrl },
      } = supabase.storage.from("product-images").getPublicUrl(filePath);

      backImageUrl = publicUrl;
    }

    // 4. Insert into DB
    const { error: dbError } = await supabase.from("products").insert({
      store_id: profile.store_id,
      name,
      sku: sku || null,
      cost_price: costPrice ? parseFloat(costPrice) : null,
      selling_price: parseFloat(price),
      current_stock: parseInt(stock),
      front_image_url: frontImageUrl,
      back_image_url: backImageUrl,
    });

    if (dbError) {
      return { success: false, error: "Database insert failed: " + dbError.message };
    }

    // For this action, we want to redirect on success, but since we're returning a response object,
    // we can't redirect directly. The calling component would need to handle the redirect.
    // However, for consistency with existing patterns, we could return success and let the UI handle redirect.
    return { success: true, message: "Product added successfully" };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Unknown error occurred" };
  }
}

export async function updateProduct(formData: FormData): Promise<ServerActionResponse> {
  try {
    const supabase = await createClient();

    // 1. Get User & Store ID
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: "Not authenticated" };
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, store_id")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      return { success: false, error: "No profile found for user" };
    }

    // 2. Extract Data
    const productId = formData.get("id") as string;
    const name = formData.get("name") as string;
    const sku = formData.get("sku") as string;
    const costPrice = formData.get("cost_price") as string;
    const sellingPrice = formData.get("selling_price") as string;
    const currentStock = formData.get("current_stock") as string;
    const frontImageFile = formData.get("front_image") as File | null;
    const backImageFile = formData.get("back_image") as File | null;

    // 3. Check if user has permission to update this product
    // Admins can update any product; store users can only update their own products
    let hasPermission = false;
    if (profile.role === "admin") {
      hasPermission = true;
    } else if (profile.role === "store_user") {
      // Check if product belongs to user's store
      const { data: product, error: productError } = await supabase
        .from("products")
        .select("store_id")
        .eq("id", productId)
        .single();

      if (productError || !product) {
        return { success: false, error: "Product not found" };
      }

      hasPermission = product.store_id === profile.store_id;
    }

    if (!hasPermission) {
      return { success: false, error: "Not authorized to update this product" };
    }

    // 4. Prepare updates
    const updates: any = {
      name,
      sku: sku || null,
      cost_price: costPrice ? parseFloat(costPrice) : null,
      selling_price: sellingPrice ? parseFloat(sellingPrice) : null,
      current_stock: currentStock ? parseInt(currentStock) : null,
    };

    // 5. Upload Front Image (If exists)
    if (frontImageFile && frontImageFile.size > 0) {
      const fileExt = frontImageFile.name.split(".").pop();
      // Use a simpler path to avoid folder issues for now
      const filePath = `${Date.now()}_front.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(filePath, frontImageFile);

      if (uploadError) {
        return { success: false, error: "Front image upload failed: " + uploadError.message };
      }

      // Get Public URL
      const {
        data: { publicUrl },
      } = supabase.storage.from("product-images").getPublicUrl(filePath);

      updates.front_image_url = publicUrl;
    }

    // 6. Upload Back Image (If exists)
    if (backImageFile && backImageFile.size > 0) {
      const fileExt = backImageFile.name.split(".").pop();
      // Use a simpler path to avoid folder issues for now
      const filePath = `${Date.now()}_back.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(filePath, backImageFile);

      if (uploadError) {
        return { success: false, error: "Back image upload failed: " + uploadError.message };
      }

      // Get Public URL
      const {
        data: { publicUrl },
      } = supabase.storage.from("product-images").getPublicUrl(filePath);

      updates.back_image_url = publicUrl;
    }

    // 7. Update in DB
    const { error: dbError } = await supabase
      .from("products")
      .update(updates)
      .eq("id", productId);

    if (dbError) {
      return { success: false, error: "Database update failed: " + dbError.message };
    }

    return { success: true, message: "Product updated successfully" };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Unknown error occurred" };
  }
}
