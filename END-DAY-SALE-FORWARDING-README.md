# End Day Sale Forwarding System

## Overview
This system enables hardware store managers to log end-of-day sales and forward them between stores according to predefined rules. The system supports multi-level forwarding chains ending with admin review.

## Features

### 1. Admin Rule Management
- Create forwarding rules between stores (source → destination)
- Enable/disable rules as needed
- View all forwarding rules with creation details
- Manage rules through intuitive admin interface

### 2. Store End-Day Sale Logging
- Manual entry of daily sales figures
- Track cash, credit, and bank sales separately
- Record total sales amount and transaction count
- Add notes for additional context
- Save as draft initially

### 3. Rule-Based Forwarding
- Automatic detection of applicable forwarding rules
- Forward sales with a single click
- Status tracking (draft → forwarded → received → reviewed)
- Clear indication of forwarding destination

### 4. Receiving Store View
- Dedicated view for received sales from other stores
- Ability to mark sales as received
- Continue forwarding if additional hops are required
- Clear visibility of source store

### 5. Chain Forwarding Support
- Support for multi-level forwarding (Store A → Store B → Store C → Admin)
- Maintains clear audit trail through the chain
- No duplication of records
- Tracks entire forwarding path

### 6. Admin Review System
- Centralized view of all forwarded sales
- Ability to mark sales as reviewed
- Track review status and timestamps
- Monitor forwarding activity across all stores

## Technical Implementation

### Database Schema
- `end_day_sales` table: Stores daily sales data with forwarding status
- `store_forwarding_rules` table: Defines forwarding rules between stores
- Proper indexing for performance
- Row-Level Security (RLS) for access control

### API Endpoints
- `GET /api/end-day-sales`: Retrieve sales based on user permissions
- `POST /api/end-day-sales`: Create new end-day sale records
- `PUT /api/end-day-sales`: Update sales (forward, receive, review)
- `GET /api/store-forwarding-rules`: Retrieve forwarding rules
- `POST /api/store-forwarding-rules`: Create new forwarding rules
- `PUT /api/store-forwarding-rules`: Update rule status

### User Interface
- Admin: `/admin/forwarding-rules` - Manage forwarding rules
- Admin: `/admin/review-sales` - Review all forwarded sales
- Store: `/store/end-day-sales` - Log and manage end-day sales
- Store: `/store/received-sales` - View received sales from other stores
- Store: `/store/end-day-sales/forward/[id]` - Forward specific sales

### Security
- Admin users have full access to all records
- Store users can access their own store's sales and received sales
- Proper authentication and authorization checks
- Input validation and sanitization

## Usage Flow

### For Admins:
1. Navigate to `/admin/forwarding-rules`
2. Create forwarding rules by selecting source and destination stores
3. Monitor and review forwarded sales at `/admin/review-sales`

### For Store Users:
1. Log end-of-day sales at `/store/end-day-sales`
2. Click "Forward" to send sales according to rules
3. Check `/store/received-sales` for incoming sales from other stores
4. Mark received sales as received and continue forwarding if needed

## Validation
- Date format validation (YYYY-MM-DD)
- Non-negative amount validation
- Total amount consistency (cash + credit + bank = total)
- Transaction count validation
- Notes length limitation
- Store ID format validation

## Error Handling
- Comprehensive error messages for validation failures
- Proper HTTP status codes
- Detailed error logging for debugging
- User-friendly error notifications

## Responsive Design
- Mobile-friendly layouts
- Consistent with existing project UI
- Black text for readability
- Clear visual indicators for different statuses