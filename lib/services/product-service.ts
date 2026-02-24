import { createClient } from '@/lib/supabase/client';
import { Product, CreateProductInput, UpdateProductInput } from '@/types/supabase';
import { createProductSchema, updateProductSchema } from '@/lib/validations/products';

const supabase = createClient();

export interface ProductFilter {
  product_type?: 'hardware' | 'sheet' | 'wooden_sheet' | 'pvc' | 'wood';
  store_id?: string;
  limit?: number;
  offset?: number;
}

export interface ProductListResponse {
  data: Product[];
  total: number;
}

export class ProductService {
  /**
   * Create a new product
   */
  static async create(productData: CreateProductInput): Promise<Product> {
    // Validate input data
    const validatedData = createProductSchema.parse(productData);

    const { data, error } = await supabase
      .from('products')
      .insert([validatedData])
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create product: ${error.message}`);
    }

    return data as Product;
  }

  /**
   * Get a product by ID
   */
  static async getById(id: string): Promise<Product | null> {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        // Record not found
        return null;
      }
      throw new Error(`Failed to get product: ${error.message}`);
    }

    return data as Product;
  }

  /**
   * Get products with optional filtering
   */
  static async list(filters?: ProductFilter): Promise<ProductListResponse> {
    let query = supabase.from('products').select('*', { count: 'exact' });

    if (filters?.product_type) {
      query = query.eq('product_type', filters.product_type);
    }

    if (filters?.store_id) {
      query = query.eq('store_id', filters.store_id);
    }

    if (filters?.limit) {
      query = query.limit(filters.limit);
    }

    if (filters?.offset) {
      query = query.range(filters.offset, filters.offset + (filters.limit || 20) - 1);
    }

    const { data, count, error } = await query;

    if (error) {
      throw new Error(`Failed to list products: ${error.message}`);
    }

    return {
      data: data as Product[],
      total: count || 0,
    };
  }

  /**
   * Update an existing product
   */
  static async update(id: string, productData: UpdateProductInput): Promise<Product> {
    // Validate input data
    const validatedData = updateProductSchema.parse({ id, ...productData });

    // Remove the id from the update data
    const { id: _, ...updateData } = validatedData;

    const { data, error } = await supabase
      .from('products')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to update product: ${error.message}`);
    }

    return data as Product;
  }

  /**
   * Delete a product by ID
   */
  static async delete(id: string): Promise<void> {
    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', id);

    if (error) {
      throw new Error(`Failed to delete product: ${error.message}`);
    }
  }

  /**
   * Get products by type
   */
  static async getByType(productType: 'hardware' | 'sheet' | 'wooden_sheet' | 'pvc' | 'wood', storeId: string): Promise<Product[]> {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('product_type', productType)
      .eq('store_id', storeId);

    if (error) {
      throw new Error(`Failed to get ${productType} products: ${error.message}`);
    }

    return data as Product[];
  }
}
