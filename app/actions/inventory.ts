"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ServerActionResponse, Product } from "@/types/supabase";

/**
 * Adds a product with an image
 */
export async function addProductWithImage(
  formData: FormData
): Promise<ServerActionResponse> {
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
    const sku = formData.get("sku") as string;
    const costPrice = formData.get("cost_price") as string;
    const sellingPrice = formData.get("selling_price") as string;
    const currentStock = formData.get("current_stock") as string;
    const imageFile = formData.get("image") as File | null;

    // 3. Upload Image (If it exists)
    let imageUrl: string | null = null;

    if (imageFile && imageFile.size > 0) {
      const fileExt = imageFile.name.split(".").pop();
      const filePath = `${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(filePath, imageFile);

      if (uploadError) {
        return {
          success: false,
          error: "Image upload failed: " + uploadError.message,
        };
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from("product-images").getPublicUrl(filePath);

      imageUrl = publicUrl;
    }

    // 4. Insert into DB
    const { error: dbError } = await supabase.from("products").insert({
      store_id: profile.store_id,
      name,
      sku: sku || null,
      cost_price: costPrice ? parseFloat(costPrice) : null,
      selling_price: sellingPrice ? parseFloat(sellingPrice) : null,
      current_stock: currentStock ? parseInt(currentStock) : null,
      image_url: imageUrl,
    });

    if (dbError) {
      return {
        success: false,
        error: "Database insert failed: " + dbError.message,
      };
    }

    // 5. Revalidate Cache (Update UI)
    revalidatePath("/store-inventory");
    revalidatePath("/(store)/store-inventory");

    return { success: true, message: "Product added successfully with image" };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}

/**
 * Updates a product with an image
 */
export async function updateProductWithImage(
  formData: FormData
): Promise<ServerActionResponse> {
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
    const imageFile = formData.get("image") as File | null;

    // 3. Permission Check
    let hasPermission = false;
    if (profile.role === "admin") {
      hasPermission = true;
    } else if (profile.role === "store_user") {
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

    // 5. Upload Image (If exists)
    if (imageFile && imageFile.size > 0) {
      const fileExt = imageFile.name.split(".").pop();
      const filePath = `${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(filePath, imageFile);

      if (uploadError) {
        return {
          success: false,
          error: "Image upload failed: " + uploadError.message,
        };
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from("product-images").getPublicUrl(filePath);

      updates.image_url = publicUrl;
    }

    // 6. Update in DB
    const { error: dbError } = await supabase
      .from("products")
      .update(updates)
      .eq("id", productId);

    if (dbError) {
      return {
        success: false,
        error: "Database update failed: " + dbError.message,
      };
    }

    // 7. Revalidate Cache
    revalidatePath("/store-inventory");
    revalidatePath("/(store)/store-inventory");

    return {
      success: true,
      message: "Product updated successfully with image",
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}

/**
 * Updates only the image of a product
 */
export async function updateProductImage(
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

    if (!profile) return { success: false, error: "No profile found" };

    const productId = formData.get("id") as string;
    const imageFile = formData.get("image") as File | null;

    let hasPermission = false;
    if (profile.role === "admin") {
      hasPermission = true;
    } else if (profile.role === "store_user") {
      const { data: product } = await supabase
        .from("products")
        .select("store_id")
        .eq("id", productId)
        .single();
      if (!product) return { success: false, error: "Product not found" };
      hasPermission = product.store_id === profile.store_id;
    }

    if (!hasPermission) return { success: false, error: "Not authorized" };
    if (!imageFile || imageFile.size === 0)
      return { success: false, error: "No image provided" };

    const fileExt = imageFile.name.split(".").pop();
    const filePath = `${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("product-images")
      .upload(filePath, imageFile);

    if (uploadError)
      return { success: false, error: "Upload failed: " + uploadError.message };

    const {
      data: { publicUrl },
    } = supabase.storage.from("product-images").getPublicUrl(filePath);

    const { error: dbError } = await supabase
      .from("products")
      .update({ image_url: publicUrl })
      .eq("id", productId);

    if (dbError)
      return { success: false, error: "Update failed: " + dbError.message };

    revalidatePath("/store-inventory");
    return { success: true, message: "Image updated successfully" };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Deletes a product image
 */
export async function deleteProductImage(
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

    if (!profile) return { success: false, error: "No profile found" };

    const productId = formData.get("id") as string;

    let hasPermission = false;
    if (profile.role === "admin") {
      hasPermission = true;
    } else if (profile.role === "store_user") {
      const { data: product } = await supabase
        .from("products")
        .select("store_id")
        .eq("id", productId)
        .single();
      if (!product) return { success: false, error: "Product not found" };
      hasPermission = product.store_id === profile.store_id;
    }

    if (!hasPermission) return { success: false, error: "Not authorized" };

    const { data: product } = await supabase
      .from("products")
      .select("image_url")
      .eq("id", productId)
      .single();

    if (product?.image_url) {
      const url = new URL(product.image_url);
      const path = url.pathname.split("/").slice(3).join("/");
      await supabase.storage.from("product-images").remove([path]);
    }

    const { error: dbError } = await supabase
      .from("products")
      .update({ image_url: null })
      .eq("id", productId);

    if (dbError)
      return { success: false, error: "Update failed: " + dbError.message };

    revalidatePath("/store-inventory");
    return { success: true, message: "Image deleted successfully" };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Gets products with images for inventory display
 */
export async function getProductsWithImages(): Promise<
  ServerActionResponse & { products?: Product[] }
> {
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

    if (!profile) return { success: false, error: "No profile found" };

    let query = supabase.from("products").select(`
      id, store_id, name, sku, cost_price, selling_price,
      current_stock, image_url, created_at
    `);

    if (profile.role === "store_user") {
      query = query.eq("store_id", profile.store_id);
    }

    const { data, error } = await query;
    if (error)
      return { success: false, error: "Query failed: " + error.message };

    return { success: true, products: data as Product[] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Gets products with images for enhanced inventory display
 */
export async function getEnhancedProductsWithImages(filters?: {
  search?: string;
  imageStatus?: "all" | "with_image" | "without_image";
  sortBy?: "name" | "created_at" | "current_stock";
  sortOrder?: "asc" | "desc";
}): Promise<ServerActionResponse & { products?: Product[] }> {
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

    if (!profile) return { success: false, error: "No profile found" };

    let query = supabase.from("products").select(`
      id, store_id, name, sku, cost_price, selling_price,
      current_stock, image_url, created_at
    `);

    if (profile.role === "store_user") {
      query = query.eq("store_id", profile.store_id);
    }

    if (filters?.search) {
      query = query.or(
        `name.ilike.%${filters.search}%,sku.ilike.%${filters.search}%`
      );
    }

    if (filters?.imageStatus && filters.imageStatus !== "all") {
      if (filters.imageStatus === "with_image")
        query = query.not("image_url", "is", null);
      if (filters.imageStatus === "without_image")
        query = query.is("image_url", null);
    }

    const sortBy = filters?.sortBy || "created_at";
    const sortOrder = filters?.sortOrder || "desc";
    query = query.order(sortBy, { ascending: sortOrder === "asc" });

    const { data, error } = await query;
    if (error)
      return { success: false, error: "Query failed: " + error.message };

    return { success: true, products: data as Product[] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
