# API Contract: Sales Enhancements

**Feature**: 1-sales-enhancements
**Created**: 2025-12-25
**Status**: Draft

## Overview

This document defines the API contracts for the sales enhancements feature, including discount functionality, receipt generation, and role-based access controls.

## Authentication

All endpoints require authentication using Supabase Auth. The `Authorization` header should contain a valid JWT token.

## Endpoints

### 1. Create Sale with Discount
- **Method**: POST
- **Path**: `/api/sales`
- **Description**: Creates a new sale with optional discount and generates a receipt number

#### Request
```
POST /api/sales
Authorization: Bearer {jwt_token}
Content-Type: application/json
```

**Request Body**:
```json
{
  "storeId": "string (UUID)",
  "customerId": "string (UUID)",
  "items": [
    {
      "productId": "string (UUID)",
      "quantity": "number (integer)",
      "unitPrice": "number"
    }
  ],
  "discount": "number (optional, default 0)",
  "paymentType": "string"
}
```

#### Response
**Success (201 Created)**:
```json
{
  "success": true,
  "data": {
    "id": "string (UUID)",
    "receiptNumber": "string",
    "totalAmount": "number",
    "discount": "number",
    "finalAmount": "number",
    "items": [
      {
        "id": "string (UUID)",
        "productId": "string (UUID)",
        "productName": "string",
        "quantity": "number",
        "unitPrice": "number",
        "totalPrice": "number"
      }
    ],
    "customer": {
      "id": "string (UUID)",
      "name": "string",
      "email": "string"
    },
    "paymentType": "string",
    "createdAt": "string (ISO date)",
    "isAdminSale": "boolean"
  }
}
```

**Error (400 Bad Request)**:
```json
{
  "success": false,
  "error": "string (validation error message)"
}
```

**Error (401 Unauthorized)**:
```json
{
  "success": false,
  "error": "string (authentication error message)"
}
```

**Error (403 Forbidden)**:
```json
{
  "success": false,
  "error": "string (authorization error message)"
}
```

### 2. Get Sale History
- **Method**: GET
- **Path**: `/api/sales/history`
- **Description**: Retrieves sales history with role-based access controls

#### Request
```
GET /api/sales/history?storeId={storeId}&startDate={date}&endDate={date}&page={number}&limit={number}
Authorization: Bearer {jwt_token}
```

**Query Parameters**:
- `storeId` (optional): Filter by specific store (admin only)
- `startDate` (optional): Filter sales from this date (ISO format)
- `endDate` (optional): Filter sales until this date (ISO format)
- `page` (optional): Page number for pagination (default: 1)
- `limit` (optional): Number of records per page (default: 20, max: 100)

#### Response
**Success (200 OK)**:
```json
{
  "success": true,
  "data": {
    "sales": [
      {
        "id": "string (UUID)",
        "receiptNumber": "string",
        "totalAmount": "number",
        "discount": "number",
        "finalAmount": "number",
        "customer": {
          "id": "string (UUID)",
          "name": "string"
        },
        "items": [
          {
            "productId": "string (UUID)",
            "productName": "string",
            "quantity": "number",
            "unitPrice": "number"
          }
        ],
        "paymentType": "string",
        "createdAt": "string (ISO date)",
        "isAdminSale": "boolean"
      }
    ],
    "pagination": {
      "page": "number",
      "limit": "number",
      "total": "number",
      "pages": "number"
    }
  }
}
```

**Error (401 Unauthorized)**:
```json
{
  "success": false,
  "error": "string (authentication error message)"
}
```

**Error (403 Forbidden)**:
```json
{
  "success": false,
  "error": "string (authorization error message)"
}
```

### 3. Get Single Sale by Receipt Number
- **Method**: GET
- **Path**: `/api/sales/receipt/{receiptNumber}`
- **Description**: Retrieves a specific sale by its receipt number

#### Request
```
GET /api/sales/receipt/{receiptNumber}
Authorization: Bearer {jwt_token}
```

**Path Parameter**:
- `receiptNumber`: The unique receipt number

#### Response
**Success (200 OK)**:
```json
{
  "success": true,
  "data": {
    "id": "string (UUID)",
    "receiptNumber": "string",
    "totalAmount": "number",
    "discount": "number",
    "finalAmount": "number",
    "customer": {
      "id": "string (UUID)",
      "name": "string",
      "email": "string"
    },
    "items": [
      {
        "id": "string (UUID)",
        "productId": "string (UUID)",
        "productName": "string",
        "quantity": "number",
        "unitPrice": "number",
        "totalPrice": "number"
      }
    ],
    "paymentType": "string",
    "createdAt": "string (ISO date)",
    "isAdminSale": "boolean"
  }
}
```

**Error (401 Unauthorized)**:
```json
{
  "success": false,
  "error": "string (authentication error message)"
}
```

**Error (403 Forbidden)**:
```json
{
  "success": false,
  "error": "string (authorization error message)"
}
```

**Error (404 Not Found)**:
```json
{
  "success": false,
  "error": "string (sale not found error message)"
}
```

### 4. Print Receipt
- **Method**: GET
- **Path**: `/api/sales/receipt/{receiptNumber}/print`
- **Description**: Returns receipt data formatted for printing

#### Request
```
GET /api/sales/receipt/{receiptNumber}/print
Authorization: Bearer {jwt_token}
Accept: text/html
```

**Path Parameter**:
- `receiptNumber`: The unique receipt number

#### Response
**Success (200 OK)**:
```html
<!DOCTYPE html>
<html>
<head>
  <title>Receipt - {receiptNumber}</title>
  <style>
    @media print {
      body { font-family: Arial, sans-serif; }
      .receipt { max-width: 4in; margin: 0 auto; }
      .header { text-align: center; border-bottom: 1px solid #000; padding-bottom: 10px; }
      .item { display: flex; justify-content: space-between; }
      .total { font-weight: bold; border-top: 1px solid #000; padding-top: 10px; }
    }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="header">
      <h2>Receipt</h2>
      <p>Receipt #: {receiptNumber}</p>
      <p>Date: {formattedDate}</p>
    </div>
    <div class="items">
      <!-- Itemized list of products -->
    </div>
    <div class="summary">
      <div class="item">
        <span>Total:</span>
        <span>${totalAmount}</span>
      </div>
      <div class="item">
        <span>Discount:</span>
        <span>-${discount}</span>
      </div>
      <div class="item total">
        <span>Final Amount:</span>
        <span>${finalAmount}</span>
      </div>
    </div>
  </div>
  <script>
    // Auto-print when loaded
    window.onload = function() {
      window.print();
    };
  </script>
</body>
</html>
```

## Error Handling

### Standard Error Response Format
All error responses follow this format:
```json
{
  "success": false,
  "error": "string (error message)",
  "code": "string (error code, optional)"
}
```

### Common Error Codes
- `AUTH_REQUIRED`: Authentication required
- `FORBIDDEN`: Insufficient permissions
- `VALIDATION_ERROR`: Request validation failed
- `RECORD_NOT_FOUND`: Requested resource not found
- `DUPLICATE_RECEIPT`: Receipt number already exists
- `INVALID_DISCOUNT`: Discount amount invalid

### Validation Rules
1. **Discount**: Must be non-negative and not exceed total amount
2. **Items**: Must contain at least one item with positive quantity
3. **Store ID**: Must match user's assigned store (for non-admin users)
4. **Receipt Number**: Must be unique (enforced at database level)