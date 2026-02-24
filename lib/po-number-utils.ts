/**
 * Extracts the date portion from a PO number string
 */
export function extractDateFromPONumber(poNumber: string): string {
  const match = poNumber.match(/\[(.*?)\]/);
  return match ? match[1] : "";
}

/**
 * Extracts the sequence number from a PO number string
 */
export function extractSequenceNumberFromPONumber(poNumber: string): number {
  const match = poNumber.match(/^(\d+)\[/);
  return match ? parseInt(match[1]) : 1;
}