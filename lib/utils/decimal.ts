/**
 * Utility functions for decimal handling and validation
 * Specifically for cost_price and selling_price fields in the hardware management system
 */

/**
 * Validates if a value is a valid decimal number
 * @param value - The value to validate
 * @param options - Validation options
 * @returns boolean indicating if the value is valid
 */
export function isValidDecimal(value: unknown, options: {
  min?: number;
  max?: number;
  decimalPlaces?: number;
} = {}): boolean {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return false;
  }

  const numValue = typeof value === 'string' ? parseFloat(value) : value;

  // Check if it's a valid number
  if (isNaN(numValue) || !isFinite(numValue)) {
    return false;
  }

  // Check min constraint
  if (options.min !== undefined && numValue < options.min) {
    return false;
  }

  // Check max constraint
  if (options.max !== undefined && numValue > options.max) {
    return false;
  }

  // Check decimal places constraint
  if (options.decimalPlaces !== undefined) {
    const decimalPlaces = (numValue.toString().split('.')[1] || '').length;
    if (decimalPlaces > options.decimalPlaces) {
      return false;
    }
  }

  return true;
}

/**
 * Formats a number to a specific number of decimal places
 * @param value - The value to format
 * @param decimalPlaces - Number of decimal places (default: 2)
 * @returns Formatted number as string
 */
export function formatDecimal(value: number | string, decimalPlaces: number = 2): string {
  const numValue = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(numValue) || !isFinite(numValue)) {
    return '0.00';
  }
  return numValue.toFixed(decimalPlaces);
}

/**
 * Validates and parses a decimal string
 * @param value - The string value to parse
 * @param options - Validation options
 * @returns Parsed number or null if invalid
 */
export function parseDecimal(value: string, options: {
  min?: number;
  max?: number;
  decimalPlaces?: number;
} = {}): number | null {
  if (!value || typeof value !== 'string') {
    return null;
  }

  // Remove any non-numeric characters except decimal point and minus sign
  const cleanedValue = value.replace(/[^0-9.-]/g, '');

  const numValue = parseFloat(cleanedValue);

  if (isNaN(numValue)) {
    return null;
  }

  // Validate using our validation function
  if (!isValidDecimal(numValue, options)) {
    return null;
  }

  return numValue;
}

/**
 * Validates product price fields (cost_price and selling_price)
 * @param price - The price value to validate
 * @returns boolean indicating if the price is valid
 */
export function isValidProductPrice(price: unknown): boolean {
  return isValidDecimal(price, {
    min: 0, // Prices should be non-negative
    decimalPlaces: 2, // Standard for currency
    max: 999999.99 // Arbitrary large max value
  });
}

/**
 * Validates that selling price is not less than cost price
 * @param costPrice - The cost price
 * @param sellingPrice - The selling price
 * @returns boolean indicating if the prices are valid relative to each other
 */
export function isValidPriceRelationship(costPrice: number | null, sellingPrice: number | null): boolean {
  if (costPrice === null || sellingPrice === null) {
    return true; // If either is null, we can't validate the relationship
  }

  return sellingPrice >= costPrice;
}