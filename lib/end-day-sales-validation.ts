// Helper functions for end day sales validation

export interface EndDaySaleData {
  date_submitted: string;
  total_sales_amount: number;
  total_transactions: number;
  cash_sales_amount: number;
  credit_sales_amount: number;
  bank_sales_amount: number;
  sales_breakdown?: any;
  notes?: string;
}

export interface ForwardingRuleData {
  source_store_id: string;
  destination_store_id: string;
  is_active?: boolean;
}

/**
 * Validates end day sale data
 * @param data The end day sale data to validate
 * @returns An array of validation errors, empty if valid
 */
export function validateEndDaySale(data: EndDaySaleData): string[] {
  const errors: string[] = [];

  // Validate date submitted
  if (!data.date_submitted) {
    errors.push('Date submitted is required');
  } else {
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(data.date_submitted)) {
      errors.push('Date submitted must be in YYYY-MM-DD format');
    } else {
      const date = new Date(data.date_submitted);
      if (isNaN(date.getTime())) {
        errors.push('Date submitted must be a valid date');
      }
    }
  }

  // Validate amounts are non-negative
  if (data.total_sales_amount < 0) {
    errors.push('Total sales amount cannot be negative');
  }
  if (data.cash_sales_amount < 0) {
    errors.push('Cash sales amount cannot be negative');
  }
  if (data.credit_sales_amount < 0) {
    errors.push('Credit sales amount cannot be negative');
  }
  if (data.bank_sales_amount < 0) {
    errors.push('Bank sales amount cannot be negative');
  }

  // Validate that individual amounts don't exceed total
  const calculatedTotal = data.cash_sales_amount + data.credit_sales_amount + data.bank_sales_amount;
  // Allow small rounding differences (e.g., due to decimal precision)
  // In the UI, we now calculate total automatically, so this validation is less strict
  if (Math.abs(calculatedTotal - data.total_sales_amount) > 0.02) {
    errors.push('Sum of cash, credit, and bank sales must equal total sales amount');
  }

  // Validate transactions count is non-negative integer
  if (data.total_transactions < 0 || !Number.isInteger(data.total_transactions)) {
    errors.push('Total transactions must be a non-negative integer');
  }

  // Validate notes length if provided
  if (data.notes && data.notes.length > 1000) {
    errors.push('Notes cannot exceed 1000 characters');
  }

  return errors;
}

/**
 * Validates forwarding rule data
 * @param data The forwarding rule data to validate
 * @returns An array of validation errors, empty if valid
 */
export function validateForwardingRule(data: ForwardingRuleData): string[] {
  const errors: string[] = [];

  if (!data.source_store_id) {
    errors.push('Source store ID is required');
  }

  if (!data.destination_store_id) {
    errors.push('Destination store ID is required');
  }

  if (data.source_store_id === data.destination_store_id) {
    errors.push('Source and destination stores cannot be the same');
  }

  return errors;
}

/**
 * Checks if a forwarding rule already exists between two stores
 * @param source_store_id The source store ID
 * @param destination_store_id The destination store ID
 * @returns Promise resolving to true if rule exists, false otherwise
 */
export async function forwardingRuleExists(
  source_store_id: string, 
  destination_store_id: string
): Promise<boolean> {
  // This would typically call the database to check if a rule exists
  // For now, returning false as this is just a helper function
  return false;
}