"use server";

import { createClient } from "@/lib/supabase/server";
import { ServerActionResponse } from "@/types/supabase";

// Helper function to check if a product already has the required image based on type
async function getProductImageInfo(
  product_type: string,
  parsedSpecs: any,
  hasNewUpload: boolean
) {
  if (hasNewUpload) {
    return true;
  }

  if (product_type === "hardware") {
    return parsedSpecs?.image_url || null;
  } else if (product_type === "sheet") {
    return (
      (parsedSpecs?.shiny_finish_image_url &&
        parsedSpecs?.textured_finish_image_url) ||
      null
    );
  }
  return null;
}

export async function addProduct(
  formData: FormData
): Promise<ServerActionResponse> {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Not authenticated" };

    const { data: profile } = await supabase
      .from("profiles")
      .select("store_id")
      .eq("id", user.id)
      .single();

    if (!profile?.store_id) return { success: false, error: "No store linked" };

    const name = formData.get("name") as string;
    const price = formData.get("price") as string;
    const stock = formData.get("stock") as string;
    const sku = formData.get("sku") as string;
    const costPrice = formData.get("cost_price") as string;
    const frontImageFile = formData.get("front_image") as File | null;
    const backImageFile = formData.get("back_image") as File | null;

    let frontImageUrl: string | null = null;
    let backImageUrl: string | null = null;

    if (frontImageFile && frontImageFile.size > 0) {
      const fileExt = frontImageFile.name.split(".").pop();
      const filePath = `${Date.now()}_front.${fileExt}`;
      await supabase.storage
        .from("product-images")
        .upload(filePath, frontImageFile);
      const {
        data: { publicUrl },
      } = supabase.storage.from("product-images").getPublicUrl(filePath);
      frontImageUrl = publicUrl;
    }

    if (backImageFile && backImageFile.size > 0) {
      const fileExt = backImageFile.name.split(".").pop();
      const filePath = `${Date.now()}_back.${fileExt}`;
      await supabase.storage
        .from("product-images")
        .upload(filePath, backImageFile);
      const {
        data: { publicUrl },
      } = supabase.storage.from("product-images").getPublicUrl(filePath);
      backImageUrl = publicUrl;
    }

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

    if (dbError)
      return { success: false, error: "Database error: " + dbError.message };

    return { success: true, message: "Product added successfully" };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function createProduct(
  formData: FormData
): Promise<ServerActionResponse> {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Not authenticated" };

    const { data: profile } = await supabase
      .from("profiles")
      .select("store_id")
      .eq("id", user.id)
      .single();
    if (!profile?.store_id) return { success: false, error: "No store linked" };

    const name = formData.get("name") as string;
    const sku = formData.get("sku") as string;
    const cost_price = formData.get("cost_price") as string;
    const selling_price = formData.get("selling_price") as string;
    const current_stock = formData.get("current_stock") as string;
    const product_type = formData.get("product_type") as string;
    const company = formData.get("company") as string;
    const company_code = formData.get("company_code") as string;
    const code = formData.get("code") as string;
    const category = formData.get("category") as string;
    const warehouse = formData.get("warehouse") as string;
    const specifications = formData.get("specifications") as string;

    let parsedSpecs = specifications ? JSON.parse(specifications) : {};

    // 1. Image Upload Logic
    const mainImageFile = formData.get("main_image") as File | null;
    const frontImageFile = formData.get("front_image") as File | null;
    const backImageFile = formData.get("back_image") as File | null;

    let mainImageUrl: string | null = null;

    if (mainImageFile && mainImageFile.size > 0) {
      const filePath = `${Date.now()}_main.${mainImageFile.name
        .split(".")
        .pop()}`;
      await supabase.storage
        .from("product-images")
        .upload(filePath, mainImageFile);
      const {
        data: { publicUrl },
      } = supabase.storage.from("product-images").getPublicUrl(filePath);
      mainImageUrl = publicUrl;
    }

    if (frontImageFile && frontImageFile.size > 0) {
      const filePath = `${Date.now()}_front.${frontImageFile.name
        .split(".")
        .pop()}`;
      await supabase.storage
        .from("product-images")
        .upload(filePath, frontImageFile);
      const {
        data: { publicUrl },
      } = supabase.storage.from("product-images").getPublicUrl(filePath);
      // For Sheets and Wood, front image is stored in specs as shiny finish
      if (product_type === "sheet" || product_type === "wood")
        parsedSpecs.shiny_finish_image_url = publicUrl;
      else mainImageUrl = publicUrl;
    }

    if (backImageFile && backImageFile.size > 0) {
      const filePath = `${Date.now()}_back.${backImageFile.name
        .split(".")
        .pop()}`;
      await supabase.storage
        .from("product-images")
        .upload(filePath, backImageFile);
      const {
        data: { publicUrl },
      } = supabase.storage.from("product-images").getPublicUrl(filePath);
      // For Sheets and Wood, back image is stored in specs as textured finish
      if (product_type === "sheet" || product_type === "wood")
        parsedSpecs.textured_finish_image_url = publicUrl;
    }

    const productData: any = {
      store_id: profile.store_id,
      name,
      sku: sku || null,
      cost_price: cost_price ? parseFloat(cost_price) : null,
      selling_price: parseFloat(selling_price),
      current_stock: parseInt(current_stock),
      product_type,
      company,
      company_code,
      code,
      category,
      warehouse,
      image_url: mainImageUrl,
      specifications: parsedSpecs,
    };

    const { error: dbError } = await supabase
      .from("products")
      .insert([productData]);
    if (dbError) return { success: false, error: dbError.message };

    return { success: true };
  } catch (error) {
    return { success: false, error: "Error creating product" };
  }
}

export async function updateProduct(
  formData: FormData
): Promise<ServerActionResponse> {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Not authenticated" };

    const { data: profile } = await supabase
      .from("profiles")
      .select("role, store_id")
      .eq("id", user.id)
      .single();
    if (!profile) return { success: false, error: "No profile" };

    const productId = formData.get("id") as string;
    const name = formData.get("name") as string;
    const sku = formData.get("sku") as string;
    const costPrice = formData.get("cost_price") as string;
    const sellingPrice = formData.get("selling_price") as string;
    const currentStock = formData.get("current_stock") as string;
    const productType = formData.get("product_type") as string;
    const specifications = formData.get("specifications") as string;

    let parsedSpecs = specifications ? JSON.parse(specifications) : {};

    // 1. Handle Restock Logic Consistency for Hardware
    if (productType === "hardware" && parsedSpecs.units) {
      parsedSpecs.units.total_pieces = parseInt(currentStock);
    }

    // 2. Handle Image Uploads for Sheets (Front/Back) and Hardware (Main)
    const mainImage = formData.get("main_image") as File | null;
    const frontImage = formData.get("front_image") as File | null;
    const backImage = formData.get("back_image") as File | null;

    const updates: any = {
      name,
      sku: sku || null,
      cost_price: costPrice ? parseFloat(costPrice) : null,
      selling_price: sellingPrice ? parseFloat(sellingPrice) : null,
      current_stock: parseInt(currentStock),
      company_code: formData.get("company_code") as string,
      code: formData.get("code") as string,
    };

    if (mainImage && mainImage.size > 0) {
      const filePath = `${Date.now()}_main.${mainImage.name.split(".").pop()}`;
      await supabase.storage.from("product-images").upload(filePath, mainImage);
      const {
        data: { publicUrl },
      } = supabase.storage.from("product-images").getPublicUrl(filePath);
      updates.image_url = publicUrl;
    }

    if (frontImage && frontImage.size > 0) {
      const filePath = `${Date.now()}_front.${frontImage.name
        .split(".")
        .pop()}`;
      await supabase.storage
        .from("product-images")
        .upload(filePath, frontImage);
      const {
        data: { publicUrl },
      } = supabase.storage.from("product-images").getPublicUrl(filePath);

      if (productType === "sheet" || productType === "wood")
        parsedSpecs.shiny_finish_image_url = publicUrl;
      else updates.image_url = publicUrl;
    }

    if (backImage && backImage.size > 0) {
      const filePath = `${Date.now()}_back.${backImage.name.split(".").pop()}`;
      await supabase.storage.from("product-images").upload(filePath, backImage);
      const {
        data: { publicUrl },
      } = supabase.storage.from("product-images").getPublicUrl(filePath);

      if (productType === "sheet" || productType === "wood")
        parsedSpecs.textured_finish_image_url = publicUrl;
    }

    // Crucial: Update the specifications column with new image URLs if they were changed
    updates.specifications = parsedSpecs;

    const { error: dbError } = await supabase
      .from("products")
      .update(updates)
      .eq("id", productId);
    if (dbError)
      return { success: false, error: "Update failed: " + dbError.message };

    return { success: true };
  } catch (error) {
    return { success: false, error: "Unknown error" };
  }
}

export async function deleteProduct(
  productId: string
): Promise<ServerActionResponse> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Not authenticated" };

    const { error: dbError } = await supabase
      .from("products")
      .delete()
      .eq("id", productId);
    if (dbError)
      return { success: false, error: "Delete failed: " + dbError.message };

    return { success: true };
  } catch (error) {
    return { success: false, error: "Error deleting product" };
  }
}
