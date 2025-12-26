/**
 * Sales service utility functions
 */

/**
 * Calculate final amount after applying discount
 * @param totalAmount The total amount before discount
 * @param discount The discount amount to apply
 * @returns The final amount after discount
 */
export function calculateFinalAmount(totalAmount: number, discount: number): number {
  // Ensure discount is not negative and doesn't exceed total amount
  if (discount < 0) {
    throw new Error('Discount cannot be negative');
  }

  if (discount > totalAmount) {
    throw new Error('Discount cannot exceed total amount');
  }

  return totalAmount - discount;
}

/**
 * Validate discount amount
 * @param totalAmount The total amount before discount
 * @param discount The discount amount to validate
 * @returns True if discount is valid, false otherwise
 */
export function validateDiscount(totalAmount: number, discount: number): boolean {
  if (typeof discount !== 'number' || typeof totalAmount !== 'number') {
    return false;
  }

  if (discount < 0 || discount > totalAmount) {
    return false;
  }

  return true;
}

/**
 * Validate receipt number format
 * @param receiptNumber The receipt number to validate
 * @returns True if receipt number is valid, false otherwise
 */
export function validateReceiptNumber(receiptNumber: string): boolean {
  if (!receiptNumber || typeof receiptNumber !== 'string') {
    return false;
  }

  // Check if receipt number follows the expected format (e.g., RCP-YYYYMMDD-NNNN)
  const receiptNumberRegex = /^RCP-\d{8}-\d{4}$/;
  return receiptNumberRegex.test(receiptNumber);
}

/**
 * Validate user role
 * @param role The user role to validate
 * @returns True if role is valid, false otherwise
 */
export function validateUserRole(role: string): boolean {
  const validRoles = ['admin', 'store_user'];
  return validRoles.includes(role);
}

/**
 * Format receipt number for display
 * @param receiptNumber The raw receipt number
 * @returns Formatted receipt number for display
 */
export function formatReceiptNumber(receiptNumber: string): string {
  if (!receiptNumber) {
    return '';
  }

  // Add any formatting if needed
  return receiptNumber;
}

/**
 * Generate a receipt number (for testing purposes)
 * In production, this would be handled by the database trigger
 */
export function generateReceiptNumber(): string {
  const date = new Date();
  const dateStr = date.toISOString().split('T')[0].replace(/-/g, '');
  const randomNum = Math.floor(1000 + Math.random() * 9000); // Random 4-digit number

  return `RCP-${dateStr}-${randomNum}`;
}