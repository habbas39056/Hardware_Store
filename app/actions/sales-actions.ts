"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

type CartItem = {
  product_id: string;
  name?: string;
  qty: number;
  price: number;
  size?: string;
  length?: string;
  width?: string;
  thickness?: string;
  discount_percent?: number;
};

type CreditSaleParams = {
  isCreditSale: boolean;
  creditCustomerName?: string;
  creditAmountPaid?: number;
};

type OnlineSaleParams = {
  isOnlineSale: boolean;
  onlineSaleImage?: File | null;
};

type PaymentSplitParams = {
  paymentMethod: "full_cash" | "full_bank" | "split" | "advance";
  cashAmount: number;
  bankAmount: number;
};

type BankDetailsParams = {
  bankName?: string;
  bankAccountNumber?: string;
  bankReferenceNumber?: string;
};

type AdvanceSaleParams = {
  expectedDeliveryDate?: string;
};

export type ProcessSaleResult = {
  success: boolean;
  saleId?: string;
  error?: string;
};

export async function processSale(
  storeId: string,
  cart: CartItem[],
  subtotal: number,
  discount: number = 0,
  customerName: string,
  creditParams?: CreditSaleParams,
  onlineParams?: OnlineSaleParams,
  paymentSplitParams?: PaymentSplitParams,
  advanceSaleParams?: AdvanceSaleParams,
  bankDetailsParams?: BankDetailsParams,
  saleCustomerId?: string,
): Promise<ProcessSaleResult> {
  const supabase = await createClient();

  // Get the current user to determine if they are an admin
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("User not authenticated");
  }

  // Get user's role and store from profile
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, store_id")
    .eq("id", user.id)
    .single();

  if (profileError) {
    throw new Error("Failed to get user profile: " + profileError.message);
  }

  // Check if user is authorized to create sale for this store
  // Admins can create sales for any store, regular users can only create for their own store
  if (profile.role !== "admin" && profile.store_id !== storeId) {
    throw new Error("Unauthorized to create sale for this store");
  }

  // Calculate final amount after discount
  const finalAmount = Math.max(0, subtotal - discount);

  // 1. Create the Main Sale Record
  const saleData: any = {
    store_id: storeId,
    user_id: user.id, // Add user_id to track who created the sale
    total_amount: subtotal,
    discount: discount,
    final_amount: finalAmount,
    customer_name: customerName,
    is_admin_sale: profile?.role === "admin", // Set admin sale flag based on user role
  };

  // Add customer ID if provided
  if (saleCustomerId) {
    // Verify the customer exists and belongs to the same store before adding to sale
    const { data: customer, error: customerError } = await supabase
      .from("customers")
      .select("id, name")
      .eq("id", saleCustomerId)
      .eq("store_id", storeId)
      .single();

    if (customerError || !customer) {
      console.warn("Customer not found or doesn't belong to this store, proceeding without customer association:", customerError?.message);
    } else {
      saleData.customer_id = saleCustomerId;
      // Also update the customer name to match the selected customer
      saleData.customer_name = customer.name;
    }
  }

  // Add credit sale fields if it's a credit sale
  if (creditParams?.isCreditSale) {
    saleData.is_credit_sale = true;
    saleData.credit_customer_name =
      creditParams.creditCustomerName || customerName || "Credit Customer";
    saleData.credit_paid = false; // Initially unpaid
    saleData.credit_amount_paid = creditParams.creditAmountPaid || 0;
  }

  // Add online sale fields if it's an online sale
  saleData.is_online_sale = onlineParams?.isOnlineSale || false;

  // Add payment split fields if provided
  if (paymentSplitParams) {
    saleData.payment_method = paymentSplitParams.paymentMethod;

    // For advance method, we still need to set cash and bank amounts for the trigger to work properly
    saleData.cash_amount = parseFloat(String(paymentSplitParams.cashAmount || 0));
    saleData.bank_amount = parseFloat(String(paymentSplitParams.bankAmount || 0));

    // Add bank details if provided (for bank payments)
    if (bankDetailsParams) {
      saleData.bank_name = bankDetailsParams.bankName || null;
      saleData.bank_account_number = bankDetailsParams.bankAccountNumber || null;
      saleData.bank_reference_number = bankDetailsParams.bankReferenceNumber || null;
    }

    // Calculate amount paid based on payment method
    if (paymentSplitParams.paymentMethod === "split") {
      saleData.amount_paid = parseFloat(
        String(paymentSplitParams.cashAmount + paymentSplitParams.bankAmount),
      );
    } else if (paymentSplitParams.paymentMethod === "full_cash") {
      saleData.amount_paid = parseFloat(String(paymentSplitParams.cashAmount));
    } else if (paymentSplitParams.paymentMethod === "full_bank") {
      saleData.amount_paid = parseFloat(String(paymentSplitParams.bankAmount));
    } else if (paymentSplitParams.paymentMethod === "advance") {
      // For advance method, track the advance payment amount made
      saleData.amount_paid = parseFloat(String(paymentSplitParams.cashAmount || 0));
      // Calculate remaining balance for advance sales
      saleData.advance_remaining_balance = Math.max(0, finalAmount - saleData.amount_paid);
    }

    // Set advance sale flag
    saleData.is_advance_sale = paymentSplitParams.paymentMethod === "advance";

    // Add expected delivery date if provided for advance sales
    if (saleData.is_advance_sale && advanceSaleParams?.expectedDeliveryDate) {
      saleData.expected_delivery_date = advanceSaleParams.expectedDeliveryDate;
    }
  } else {
    // Default to full cash if no payment split params provided
    saleData.payment_method = "full_cash";
    saleData.cash_amount = parseFloat(String(finalAmount));
    saleData.bank_amount = 0;
    saleData.amount_paid = parseFloat(String(finalAmount));
    saleData.is_advance_sale = false;
  }

  // Handle online sale image upload if provided
  if (onlineParams?.isOnlineSale && onlineParams.onlineSaleImage) {
    const onlineSaleImageFile = onlineParams.onlineSaleImage;
    if (onlineSaleImageFile && onlineSaleImageFile.size > 0) {
      // Create a unique file path
      const fileExt = onlineSaleImageFile.name.split(".").pop();
      const filePath = `${Date.now()}_online_sale_${Math.random().toString(36).substring(2, 10)}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("sale-images")
        .upload(filePath, onlineSaleImageFile);

      if (uploadError) {
        console.error("Upload error:", uploadError);
      } else {
        const {
          data: { publicUrl },
        } = supabase.storage.from("sale-images").getPublicUrl(filePath);
        saleData.online_sale_image_url = publicUrl;
      }
    }
  }

  // Retry mechanism to handle potential race conditions in receipt number generation
  let saleResult;
  let attempt = 0;
  const maxAttempts = 3;

  while (attempt < maxAttempts) {
    const { data, error } = await supabase
      .from("sales")
      .insert(saleData)
      .select("id, receipt_number") // Important: Select receipt_number to log it properly in payment_in_log
      .single();

    if (!error) {
      saleResult = data;
      break;
    }

    // If it's a duplicate receipt number error, retry
    if (
      error.message.includes("sales_receipt_number_key") ||
      error.message.includes("duplicate key")
    ) {
      attempt++;
      if (attempt >= maxAttempts) {
        return {
          success: false,
          error: "Failed to create sale after " + maxAttempts + " attempts: " + error.message,
        };
      }
      // Wait a short time before retrying to allow any locks to be released
      await new Promise((resolve) => setTimeout(resolve, 100 * attempt));
    } else {
      // Check if this is a credit limit exceeded error
      if (error.message.includes("Credit limit exceeded")) {
        return {
          success: false,
          error: error.message, // Return the original message which is already descriptive
        };
      }

      // If it's a different error, don't retry
      return {
        success: false,
        error: "Failed to create sale: " + error.message,
      };
    }
  }

  const sale = saleResult!;
  const initialPaymentAmount = saleData.amount_paid || 0;
  if (initialPaymentAmount > 0 || saleData.is_credit_sale) {
    const { error: logError } = await supabase.from("payment_in_log").insert({
      sale_id: sale.id,
      receipt_number: sale.receipt_number || "PENDING", // Capture from the inserted sale
      cash_amount: saleData.cash_amount || 0,
      bank_amount: saleData.bank_amount || 0,
      total_amount: initialPaymentAmount,
      status: saleData.is_credit_sale ? "partial" : "paid",
      payment_ref: "Initial Sale Payment",
    });

    if (logError)
      console.error("Initial payment log failed:", logError.message);
  }

  // 2. Prepare Sale Items Data
  const saleItems = cart.map((item) => ({
    sale_id: sale.id,
    product_id: item.product_id,
    product_name: item.name || "Unknown Product",
    quantity: item.qty,
    unit_price: item.price,
    item_size: item.size || null,
    item_length: item.length || null,
    item_width: item.width || null,
    item_thickness: item.thickness || null,
    discount_percent: item.discount_percent || 0,
  }));

  // 3. Insert Sale Items
  const { error: itemsError } = await supabase
    .from("sale_items")
    .insert(saleItems);

  if (itemsError) {
    console.error("SUPABASE ERROR DETAILS:", itemsError); // Check your server terminal!
    throw new Error(`DB Error: ${itemsError.message} - ${itemsError.details}`);
  }

  // 4. DECREASE STOCK for each product
  for (const item of cart) {
    // Skip stock decrement for advance sales of out-of-stock items
    const isAdvanceSale = paymentSplitParams?.paymentMethod === "advance";

    if (isAdvanceSale) {
      // For advance sales, we don't decrement stock immediately
      // Instead, we'll mark the sale as an advance sale and track it for later fulfillment
      continue;
    }

    const { error: stockError } = await supabase.rpc("decrement_stock", {
      p_id: item.product_id,
      qty: item.qty,
    });

    if (stockError) {
      // If decrement_stock RPC fails, fall back to direct update
      // First, check if there's sufficient stock
      const { data: product, error: productError } = await supabase
        .from("products")
        .select("current_stock")
        .eq("id", item.product_id)
        .single();

      if (productError || !product) {
        throw new Error(
          `Failed to get product stock for product ${item.product_id}: ${productError?.message || "Product not found"}`,
        );
      }

      if (product.current_stock < item.qty) {
        throw new Error(
          `Insufficient stock for product ${item.product_id}. Available: ${product.current_stock}, Requested: ${item.qty}`,
        );
      }

      // Update stock directly
      const { error: updateError } = await supabase
        .from("products")
        .update({ current_stock: product.current_stock - item.qty })
        .eq("id", item.product_id);

      if (updateError) {
        throw new Error(
          `Failed to update stock for product ${item.product_id}: ${updateError.message}`,
        );
      }
    }
  }

  revalidatePath("/store-sales");
  revalidatePath("/store-inventory");
  revalidatePath("/admin-sales"); // Also revalidate admin sales to keep them in sync
  // If a customer ID was provided, update their total spent
  if (saleData.customer_id) {
    try {
      // Attempt to update customer's total spent
      // First, try to fetch the customer
      const { data: customer, error: customerError } = await supabase
        .from('customers')
        .select('total_spent')
        .eq('id', saleData.customer_id)
        .single();

      if (customerError) {
        // This could be because the customers table doesn't exist or the customer doesn't exist
        console.warn('Customer lookup failed:', customerError);
      } else if (customer) {
        const newTotalSpent = (customer.total_spent || 0) + finalAmount;

        // Update the customer's total spent using the dedicated function to avoid trigger conflicts
        const { error: updateError } = await supabase
          .rpc('update_customer_total_spent_only', {
            p_customer_id: saleData.customer_id,
            p_new_total_spent: newTotalSpent
          });

        if (updateError) {
          console.error('Error updating customer total spent:', updateError);

          // Fallback to direct update if RPC fails
          const { error: fallbackError } = await supabase
            .from('customers')
            .update({ total_spent: newTotalSpent })
            .eq('id', saleData.customer_id);

          if (fallbackError) {
            console.error('Fallback update also failed:', fallbackError);
          }
        }
      } else {
        console.warn('Customer not found for ID:', saleData.customer_id);
      }
    } catch (error) {
      console.error('Error in customer update process:', error);
      // Don't throw an error here as it shouldn't prevent the sale from completing
    }
  }

  // Return the sale ID; the receipt number will be available from the database trigger
  return { success: true, saleId: sale.id };
}

export async function updateCreditSale(
  saleId: string,
  creditCustomerName?: string,
  creditPaid?: boolean,
  creditAmountPaid?: number,
) {
  const supabase = await createClient();

  // Get the current user to determine if they are an admin
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("User not authenticated");
  }

  // Get user's role and store from profile
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, store_id")
    .eq("id", user.id)
    .single();

  if (profileError) {
    throw new Error("Failed to get user profile: " + profileError.message);
  }

  // Check if user is authorized to update this sale
  // Admins can update any sale, regular users can only update sales from their store
  const { data: sale, error: saleError } = await supabase
    .from("sales")
    .select("store_id, is_credit_sale")
    .eq("id", saleId)
    .single();

  if (saleError) {
    throw new Error("Failed to fetch sale: " + saleError.message);
  }

  // Verify this is a credit sale before updating credit fields
  if (!sale.is_credit_sale) {
    throw new Error("Cannot update credit fields for a non-credit sale");
  }

  if (profile.role !== "admin" && sale.store_id !== profile.store_id) {
    throw new Error("Unauthorized to update this sale");
  }

  // Prepare update data
  const updateData: any = {};
  if (creditCustomerName !== undefined) {
    updateData.credit_customer_name = creditCustomerName;
  }
  if (creditPaid !== undefined) {
    updateData.credit_paid = creditPaid;
  }
  if (creditAmountPaid !== undefined) {
    updateData.credit_amount_paid = creditAmountPaid;
  }

  // Update the credit sale
  const { error: updateError } = await supabase
    .from("sales")
    .update(updateData)
    .eq("id", saleId);

  if (updateError) {
    throw new Error("Failed to update credit sale: " + updateError.message);
  }

  // Revalidate the appropriate paths
  revalidatePath("/store-sales");
  revalidatePath("/admin-sales");
  revalidatePath("/sales"); // For store users
  return { success: true };
}

export async function completeAdvanceSale(
  saleId: string,
  expectedDeliveryDate?: string,
  advanceRemainingBalance?: number
) {
  const supabase = await createClient();

  // Get the current user to determine if they are an admin
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("User not authenticated");
  }

  // Get user's role and store from profile
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, store_id")
    .eq("id", user.id)
    .single();

  if (profileError) {
    throw new Error("Failed to get user profile: " + profileError.message);
  }

  // Fetch the sale to verify it's an advance sale and belongs to the correct store
  const { data: sale, error: saleError } = await supabase
    .from("sales")
    .select(`
      id,
      receipt_number,
      store_id,
      is_advance_sale,
      advance_completed,
      advance_remaining_balance,
      final_amount
    `)
    .eq("id", saleId)
    .single();

  if (saleError || !sale) {
    throw new Error("Failed to fetch sale: " + saleError?.message || "Sale not found");
  }

  // Verify this is an advance sale that hasn't been completed yet
  if (!sale.is_advance_sale || sale.advance_completed) {
    throw new Error("Cannot complete this sale - it's not an incomplete advance sale");
  }

  // Check if user is authorized to complete this sale
  if (profile.role !== "admin" && sale.store_id !== profile.store_id) {
    throw new Error("Unauthorized to complete this advance sale");
  }

  // Fetch sale items to verify inventory availability
  const { data: saleItems, error: itemsError } = await supabase
    .from("sale_items")
    .select("product_id, quantity")
    .eq("sale_id", saleId);

  if (itemsError) {
    throw new Error("Failed to fetch sale items: " + itemsError.message);
  }

  if (!saleItems) {
    throw new Error("No sale items found for this sale");
  }

  // For each item, fetch product information separately to avoid nested structure issues
  for (const item of saleItems) {
    const { data: product, error: productError } = await supabase
      .from("products")
      .select("current_stock, name")
      .eq("id", item.product_id)
      .single();

    if (productError || !product) {
      throw new Error(
        `Failed to get product information for product ${item.product_id}: ${productError?.message || "Product not found"}`
      );
    }

    if (product.current_stock < item.quantity) {
      throw new Error(
        `Insufficient stock for product ${product.name}. Available: ${product.current_stock}, Required: ${item.quantity}`
      );
    }
  }

  // Perform stock decrement for all items
  for (const item of saleItems) {
    const { error: stockError } = await supabase.rpc("decrement_stock", {
      p_id: item.product_id,
      qty: item.quantity,
    });

    if (stockError) {
      // If decrement_stock RPC fails, fall back to direct update
      const { data: product, error: productError } = await supabase
        .from("products")
        .select("current_stock")
        .eq("id", item.product_id)
        .single();

      if (productError || !product) {
        throw new Error(
          `Failed to get product stock for product ${item.product_id}: ${productError?.message || "Product not found"}`
        );
      }

      if (product.current_stock < item.quantity) {
        throw new Error(
          `Insufficient stock for product ${item.product_id}. Available: ${product.current_stock}, Required: ${item.quantity}`
        );
      }

      // Update stock directly
      const { error: updateError } = await supabase
        .from("products")
        .update({ current_stock: product.current_stock - item.quantity })
        .eq("id", item.product_id);

      if (updateError) {
        throw new Error(
          `Failed to update stock for product ${item.product_id}: ${updateError.message}`
        );
      }
    }
  }

  // Update the sale to mark it as completed
  const updateData: any = {
    advance_completed: true,
    advance_completed_at: new Date().toISOString(), // Add completed timestamp
  };

  if (expectedDeliveryDate) {
    updateData.expected_delivery_date = expectedDeliveryDate;
  }

  if (advanceRemainingBalance !== undefined) {
    updateData.advance_remaining_balance = advanceRemainingBalance;
  }

  const { error: updateError } = await supabase
    .from("sales")
    .update(updateData)
    .eq("id", saleId);

  if (updateError) {
    throw new Error("Failed to update advance sale status: " + updateError.message);
  }

  // Calculate if a payment was made to clear the balance
  if (advanceRemainingBalance !== undefined) {
    const previousBalance = Number(sale.advance_remaining_balance || 0);
    const newBalance = Number(advanceRemainingBalance);
    const amountPaid = Math.max(0, previousBalance - newBalance);

    if (amountPaid > 0) {
      // Log the payment in payment_in_log
      await supabase.from("payment_in_log").insert({
        sale_id: saleId,
        receipt_number: sale.receipt_number || "PENDING",
        cash_amount: amountPaid,
        bank_amount: 0,
        total_amount: amountPaid,
        status: newBalance <= 0 ? "paid" : "partial",
        payment_ref: "Advance Sale Completion Payment",
      });
    }
  }

  revalidatePath("/store-sales");
  revalidatePath("/store-inventory");
  revalidatePath("/admin-sales");

  return { success: true, saleId };
}

export async function searchSales(formData: FormData) {
  const query = formData.get("query") as string;

  if (query) {
    redirect(`/admin-sales?query=${encodeURIComponent(query)}`);
  } else {
    redirect("/admin-sales");
  }
}
