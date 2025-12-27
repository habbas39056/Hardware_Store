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

export async function createProduct(formData: FormData): Promise<ServerActionResponse> {
  try {
    const supabase = await createClient();

    // Get user to verify authentication
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return { success: false, error: "Not authenticated" };
    }

    // Get user profile to get store_id
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("store_id")
      .eq("id", user.id)
      .single();

    if (profileError || !profile?.store_id) {
      return { success: false, error: "No store linked to user" };
    }

    // Extract data from FormData
    const name = formData.get("name") as string;
    const sku = formData.get("sku") as string;
    const cost_price = formData.get("cost_price") as string;
    const selling_price = formData.get("selling_price") as string;
    const current_stock = formData.get("current_stock") as string;
    const product_type = formData.get("product_type") as string;
    const company = formData.get("company") as string;
    const category = formData.get("category") as string;
    const warehouse = formData.get("warehouse") as string;
    const specifications = formData.get("specifications") as string;

    // Handle image uploads
    let parsedSpecs = null;
    if (specifications) {
      try {
        parsedSpecs = JSON.parse(specifications);
      } catch (e) {
        return { success: false, error: "Invalid specifications format: " + (e as Error).message };
      }
    }

    // Handle image uploads
    let frontImageUrl: string | null = null;
    let backImageUrl: string | null = null;

    const frontImageFile = formData.get("front_image") as File | null;
    const backImageFile = formData.get("back_image") as File | null;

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

    // Create the product data object
    const productData: any = {
      store_id: profile.store_id,
      name,
      sku: sku || null,
      cost_price: cost_price ? parseFloat(cost_price) : null,
      selling_price: parseFloat(selling_price),
      current_stock: parseInt(current_stock),
      product_type: product_type || null,
      company: company || null,
      category: category || null,
      warehouse: warehouse || null,
    };

    // Handle image URLs based on product type
    if (product_type === 'wooden_sheet' && parsedSpecs) {
      // For wooden sheets, store front/back image URLs inside specifications
      if (!parsedSpecs) {
        parsedSpecs = {};
      }
      if (frontImageUrl) {
        parsedSpecs.front_image_url = frontImageUrl;
      }
      if (backImageUrl) {
        parsedSpecs.back_image_url = backImageUrl;
      }
      productData.specifications = parsedSpecs;
    } else {
      // For hardware items and other products, use regular image_url field
      if (frontImageUrl) {
        productData.image_url = frontImageUrl; // Using image_url as main image
      }
      if (backImageUrl) {
        productData.back_image_url = backImageUrl; // Using back_image_url for back image
      }
      if (parsedSpecs) {
        productData.specifications = parsedSpecs;
      }
    }

    // Insert the product
    const { error: dbError } = await supabase.from("products").insert([productData]);

    if (dbError) {
      return { success: false, error: "Database insert failed: " + dbError.message };
    }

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

export async function deleteProduct(productId: string): Promise<ServerActionResponse> {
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

    // 2. Check if user has permission to delete this product
    // Admins can delete any product; store users can only delete their own products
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
      return { success: false, error: "Not authorized to delete this product" };
    }

    // 3. Delete the product
    const { error: dbError } = await supabase
      .from("products")
      .delete()
      .eq("id", productId);

    if (dbError) {
      return { success: false, error: "Database delete failed: " + dbError.message };
    }

    return { success: true, message: "Product deleted successfully" };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Unknown error occurred" };
  }
}