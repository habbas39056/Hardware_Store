"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { Customer } from "@/types/supabase";

export type CreateCustomerInput = {
  store_id: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  opening_balance?: number;
  credit_limit?: number;
};

export type UpdateCustomerInput = {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  opening_balance?: number;
  credit_limit?: number;
};

export async function getCustomers(storeId: string) {
  const supabase = await createClient();

  // First, check if the customers table exists
  const { error: tableCheckError } = await supabase
    .from("customers")
    .select("id")
    .limit(1);

  if (tableCheckError && tableCheckError.message.includes("does not exist")) {
    // If the table doesn't exist, return empty array
    console.warn("Customers table does not exist, returning empty array");
    return [] as unknown as Customer[];
  }

  // Try to select all fields first, if that fails, select only known fields
  let data;
  let error;

  ({ data, error } = await supabase
    .from("customers")
    .select("*")
    .eq("store_id", storeId)
    .order("created_at", { ascending: false }));

  if (error) {
    console.warn(
      "Warning: Full customer select failed, trying basic fields:",
      error,
    );

    // If full select fails, try with basic fields only
    ({ data, error } = await supabase
      .from("customers")
      .select(
        "id, store_id, name, email, phone, total_spent, total_credit_due, created_at",
      )
      .eq("store_id", storeId)
      .order("created_at", { ascending: false }));

    if (error) {
      console.error("Error fetching customers:", error);
      // If all attempts fail, return empty array instead of throwing error
      return [] as unknown as Customer[];
    }
  }

  return data as unknown as Customer[];
}

export async function getCustomerById(customerId: string) {
  const supabase = await createClient();

  console.log("Attempting to fetch customer with ID:", customerId);

  // First, check if the customers table exists
  const { error: tableCheckError } = await supabase
    .from("customers")
    .select("id")
    .limit(1);

  if (tableCheckError && tableCheckError.message?.includes("does not exist")) {
    // If the table doesn't exist, throw an error
    console.warn("Customers table does not exist");
    throw new Error("Customers table does not exist");
  }

  // Try to select all fields first, if that fails, select only known fields
  let data;
  let error;

  ({ data, error } = await supabase
    .from("customers")
    .select("*")
    .eq("id", customerId)
    .single());

  console.log("First query result - data:", data, "error:", error);

  if (error) {
    console.warn(
      "Warning: Full customer select failed, trying basic fields:",
      error,
    );

    // If full select fails, try with basic fields only
    ({ data, error } = await supabase
      .from("customers")
      .select(
        "id, store_id, name, email, phone, total_spent, total_credit_due, created_at",
      )
      .eq("id", customerId)
      .single());

    console.log("Second query result - data:", data, "error:", error);

    if (error) {
      console.error("Error fetching customer:", error);
      console.error(
        "Error details - message:",
        error?.message,
        "code:",
        error?.code,
        "details:",
        error?.details,
        "hint:",
        error?.hint,
      );

      // Check if the error is due to RLS policy (permission denied) vs. customer not existing
      if (error.code === "42501") {
        // Permission denied error code
        throw new Error(
          `Permission denied: Cannot access customer with ID ${customerId}. This may be due to store access restrictions.`,
        );
      } else if (error.code === "PGRST116") {
        // Row not found
        throw new Error(`Customer with ID ${customerId} does not exist.`);
      } else {
        throw new Error(
          `Failed to fetch customer: ${error?.message || "Unknown error"}`,
        );
      }
    }
  }

  console.log("Successfully fetched customer:", data);
  return data as unknown as Customer;
}

export async function createCustomer(input: CreateCustomerInput) {
  const supabase = await createClient();

  // First, check if the customers table exists
  const { error: tableCheckError } = await supabase
    .from("customers")
    .select("id")
    .limit(1);

  if (tableCheckError && tableCheckError.message.includes("does not exist")) {
    // If the table doesn't exist, we can't create a customer
    console.warn("Customers table does not exist");
    throw new Error("Customers table does not exist");
  }

  // Get the current user to verify authorization
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (!user || userError) {
    throw new Error("User not authenticated");
  }

  // Verify user has access to the store
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("store_id, role")
    .eq("id", user.id)
    .single();

  if (profileError) {
    throw new Error("Failed to get user profile");
  }

  // Check if user is authorized to create customer for this store
  if (profile.role !== "admin" && profile.store_id !== input.store_id) {
    throw new Error("Unauthorized to create customer for this store");
  }

  // Build the insert data carefully, only including fields that exist
  const insertData: any = {
    store_id: input.store_id,
    name: input.name,
  };

  if (input.phone !== undefined) insertData.phone = input.phone;
  if (input.email !== undefined) insertData.email = input.email;
  if (input.address !== undefined) insertData.address = input.address;
  if (input.opening_balance !== undefined) insertData.opening_balance = input.opening_balance;
  if (input.credit_limit !== undefined) insertData.credit_limit = input.credit_limit;

  const { data, error } = await supabase
    .from("customers")
    .insert(insertData)
    .select()
    .single();

  if (error) {
    console.error("Error creating customer:", error);
    console.error("Error details:", {
      message: error.message,
      details: error.details,
      hint: error.hint,
      code: error.code,
    });

    // Try with minimal required fields only
    const minimalData: any = {
      store_id: input.store_id,
      name: input.name,
    };

    // Try to add phone if it's provided and not causing issues
    if (input.phone) {
      try {
        const { data: testMinimalData, error: testError } = await supabase
          .from("customers")
          .insert({ ...minimalData, phone: input.phone })
          .select()
          .single();

        if (!testError) {
          revalidatePath("/customers"); // Revalidate customer list page
          return testMinimalData as unknown as Customer;
        }
      } catch (e) {
        console.warn("Phone field may not exist, continuing without it");
      }
    }

    // Final attempt with just required fields
    const { data: finalData, error: finalError } = await supabase
      .from("customers")
      .insert(minimalData)
      .select()
      .single();

    if (finalError) {
      console.error("Error creating customer with minimal data:", finalError);
      throw new Error(`Failed to create customer: ${finalError.message}`);
    }

    revalidatePath("/customers"); // Revalidate customer list page
    return finalData as unknown as Customer;
  }

  revalidatePath("/customers"); // Revalidate customer list page
  return data as unknown as Customer;
}

export async function updateCustomer(
  customerId: string,
  input: UpdateCustomerInput,
) {
  const supabase = await createClient();

  // First, check if the customers table exists
  const { error: tableCheckError } = await supabase
    .from("customers")
    .select("id")
    .limit(1);

  if (tableCheckError && tableCheckError.message.includes("does not exist")) {
    // If the table doesn't exist, we can't update the customer
    console.warn("Customers table does not exist");
    throw new Error("Customers table does not exist");
  }

  // Get the current user to verify authorization
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (!user || userError) {
    throw new Error("User not authenticated");
  }

  // Get the customer to verify store access
  const { data: customer, error: customerError } = await supabase
    .from("customers")
    .select("store_id")
    .eq("id", customerId)
    .single();

  if (customerError) {
    throw new Error("Failed to fetch customer for verification");
  }

  // Verify user has access to the store
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("store_id, role")
    .eq("id", user.id)
    .single();

  if (profileError) {
    throw new Error("Failed to get user profile");
  }

  // Check if user is authorized to update customer for this store
  if (profile.role !== "admin" && profile.store_id !== customer.store_id) {
    throw new Error("Unauthorized to update customer for this store");
  }

  // Build update data carefully, only including fields that exist
  const updateData: any = {};

  if (input.name !== undefined) updateData.name = input.name;
  if (input.phone !== undefined) updateData.phone = input.phone;
  if (input.email !== undefined) updateData.email = input.email;
  if (input.address !== undefined) updateData.address = input.address;
  if (input.opening_balance !== undefined) updateData.opening_balance = input.opening_balance;
  if (input.credit_limit !== undefined) updateData.credit_limit = input.credit_limit;

  try {
    if (Object.keys(updateData).length === 0) {
      // If there's nothing to update, just return the current customer
      const { data: currentCustomer } = await supabase
        .from("customers")
        .select("*")
        .eq("id", customerId)
        .single();

      revalidatePath(`/customers/${customerId}`); // Revalidate customer detail page
      revalidatePath("/customers"); // Revalidate customer list page
      return currentCustomer as Customer;
    }

    const { data, error } = await supabase
      .from("customers")
      .update(updateData)
      .eq("id", customerId)
      .select()
      .single();

    if (error) {
      console.error("Error updating customer:", error);

      // Try with individual fields to isolate the problematic one
      let updatedSuccessfully = false;
      const errorFields = [];

      if (input.name !== undefined && !updatedSuccessfully) {
        try {
          const { error: nameError } = await supabase
            .from("customers")
            .update({ name: input.name })
            .eq("id", customerId);

          if (!nameError) updatedSuccessfully = true;
        } catch (e) {
          errorFields.push("name");
        }
      }

      if (input.phone !== undefined && !updatedSuccessfully) {
        try {
          const { error: phoneError } = await supabase
            .from("customers")
            .update({ phone: input.phone })
            .eq("id", customerId);

          if (!phoneError) updatedSuccessfully = true;
        } catch (e) {
          errorFields.push("phone");
        }
      }

      if (input.email !== undefined && !updatedSuccessfully) {
        try {
          const { error: emailError } = await supabase
            .from("customers")
            .update({ email: input.email })
            .eq("id", customerId);

          if (!emailError) updatedSuccessfully = true;
        } catch (e) {
          errorFields.push("email");
        }
      }

      if (input.address !== undefined && !updatedSuccessfully) {
        try {
          const { error: addressError } = await supabase
            .from("customers")
            .update({ address: input.address })
            .eq("id", customerId);

          if (!addressError) updatedSuccessfully = true;
        } catch (e) {
          errorFields.push("address");
        }
      }

      if (!updatedSuccessfully) {
        throw new Error(
          "Failed to update customer - none of the fields could be updated",
        );
      }
    }

    revalidatePath(`/customers/${customerId}`); // Revalidate customer detail page
    revalidatePath("/customers"); // Revalidate customer list page

    // Return the updated customer data
    const { data: updatedCustomer } = await supabase
      .from("customers")
      .select("*")
      .eq("id", customerId)
      .single();

    return updatedCustomer as Customer;
  } catch (updateError) {
    console.error("Exception during customer update:", updateError);
    throw new Error("Failed to update customer");
  }
}

export async function deleteCustomer(customerId: string) {
  const supabase = await createClient();

  // Get the current user to verify authorization
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (!user || userError) {
    throw new Error("User not authenticated");
  }

  // Get the customer to verify store access
  const { data: customer, error: customerError } = await supabase
    .from("customers")
    .select("store_id")
    .eq("id", customerId)
    .single();

  if (customerError) {
    throw new Error("Failed to fetch customer for verification");
  }

  // Verify user has access to the store
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("store_id, role")
    .eq("id", user.id)
    .single();

  if (profileError) {
    throw new Error("Failed to get user profile");
  }

  // Check if user is authorized to delete customer for this store
  if (profile.role !== "admin" && profile.store_id !== customer.store_id) {
    throw new Error("Unauthorized to delete customer for this store");
  }

  const { error } = await supabase
    .from("customers")
    .delete()
    .eq("id", customerId);

  if (error) {
    console.error("Error deleting customer:", error);
    throw new Error("Failed to delete customer");
  }

  revalidatePath("/customers"); // Revalidate customer list page
  return { success: true };
}

export async function searchCustomers(storeId: string, query: string) {
  const supabase = await createClient();

  // First, check if the customers table exists
  const { error: tableCheckError } = await supabase
    .from("customers")
    .select("id")
    .limit(1);

  if (tableCheckError && tableCheckError.message.includes("does not exist")) {
    // If the table doesn't exist, return empty array
    console.warn(
      "Customers table does not exist, returning empty search results",
    );
    return [] as unknown as Customer[];
  }

  // Try to select all fields first, if that fails, select only known fields
  let selectFields = "*";
  let data;
  let error;
  let queryBuilder: any;
  // Attempt to fetch with all fields
  queryBuilder = supabase
    .from("customers")
    .select(
      "id, store_id, name, email, phone, total_spent, total_credit_due, created_at",
    )
    .eq("store_id", storeId);

  if (query) {
    queryBuilder = queryBuilder.or(
      `name.ilike.%${query}%,email.ilike.%${query}%,phone.ilike.%${query}%`,
    );
  }

  ({ data, error } = await queryBuilder.order("created_at", {
    ascending: false,
  }));

  if (error) {
    console.warn(
      "Warning: Full customer select failed, trying basic fields:",
      error,
    );

    // If full select fails, try with basic fields only
    queryBuilder = supabase
      .from("customers")
      .select(
        "id, store_id, name, email, phone, total_spent, total_credit_due, created_at",
      )
      .eq("store_id", storeId);

    if (query) {
      queryBuilder = queryBuilder.or(
        `name.ilike.%${query}%,email.ilike.%${query}%,phone.ilike.%${query}%`,
      );
    }

    ({ data, error } = await queryBuilder.order("created_at", {
      ascending: false,
    }));

    if (error) {
      console.error("Error searching customers:", error);
      throw new Error("Failed to search customers");
    }
  }

  return data as unknown as Customer[];
}

export async function getCustomerSalesHistory(customerId: string): Promise<any[]> {
  const supabase = await createClient();

  // First, check if the customers table exists
  const { error: tableCheckError } = await supabase
    .from("customers")
    .select("id")
    .limit(1);

  let customerInfo: any = null;

  if (tableCheckError && tableCheckError.message.includes("does not exist")) {
    // If the customers table doesn't exist, we can't fetch by customer_id
    // In this case, we'll return an empty array
    console.warn(
      "Customers table does not exist, returning empty sales history",
    );
    return [];
  } else {
    // Get the current user to verify authorization
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (!user || userError) {
      throw new Error("User not authenticated");
    }

    // Get the customer to verify store access
    const { data: customer, error: customerError } = await supabase
      .from("customers")
      .select("store_id, name")
      .eq("id", customerId)
      .single();

    if (customerError) {
      throw new Error("Failed to fetch customer for verification");
    }

    customerInfo = customer;

    // Verify user has access to the store
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("store_id, role")
      .eq("id", user.id)
      .single();

    if (profileError) {
      throw new Error("Failed to get user profile");
    }

    // Check if user is authorized to view sales for this store
    if (
      profile.role !== "admin" &&
      profile.store_id !== customerInfo.store_id
    ) {
      throw new Error("Unauthorized to view sales for this store");
    }
  }

  // Get sales for this customer by customer_id - try full select first, then basic fields

  // Get sales for this customer by customer_id - try full select first, then basic fields
  let salesData: any[] | null = [];
  let salesError;

  // First, try to get sales linked by customer_id
  ({ data: salesData, error: salesError } = await supabase
    .from("sales")
    .select(
      `
      id,
      receipt_number,
      total_amount,
      discount,
      final_amount,
      created_at,
      customer_name
    `,
    )
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false }));

  if (salesError) {
    console.warn(
      "Warning: Full sales select by customer_id failed, trying basic fields:",
      salesError,
    );

    // Try with basic fields only
    ({ data: salesData, error: salesError } = await supabase
      .from("sales")
      .select(
        "id, receipt_number, total_amount, discount, final_amount, created_at, customer_name",
      )
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false }));

    if (salesError) {
      console.warn(
        "Warning: Sales fetch by customer_id failed completely, falling back to customer name:",
        salesError,
      );
      // If customer_id approach fails, try to find sales by customer name
      if (customerInfo?.name) {
        ({ data: salesData, error: salesError } = await supabase
          .from("sales")
          .select(
            "id, receipt_number, total_amount, discount, final_amount, created_at, customer_name",
          )
          .ilike("customer_name", `%${customerInfo.name}%`) // Using ilike for case-insensitive partial match
          .order("created_at", { ascending: false }));

        if (salesError) {
          console.error("Error fetching sales by customer name:", salesError);
          return []; // Return empty array if both methods fail
        }
      } else {
        return []; // Return empty array if we can't get customer name
      }
    }
  }

  return salesData || [];
}
