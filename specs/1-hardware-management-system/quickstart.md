# Quickstart Guide: Multi-Store Hardware Management System

## Prerequisites
- Node.js 18+ installed
- Git installed
- Supabase account and project set up

## Setup Instructions

### 1. Environment Setup
```bash
# Clone the repository
git clone <your-repo-url>
cd <repo-name>

# Install dependencies
npm install

# Create .env.local file with your Supabase credentials
cp .env.example .env.local
# Update SUPABASE_URL and SUPABASE_ANON_KEY with your Supabase project credentials
```

### 2. Database Setup
1. In your Supabase dashboard:
   - Create the required tables with the exact schema specified
   - Set up Row Level Security (RLS) policies for store-level data isolation
   - Create a storage bucket named 'products' for image uploads

### 3. Run the Application
```bash
# Start the development server
npm run dev

# Application will be available at http://localhost:3000
```

## Initial Configuration

### 1. Admin User Setup
1. Create an account through the standard signup process
2. In Supabase dashboard, go to Authentication → Users
3. Note the user ID of the new user
4. Go to Table Editor → profiles
5. Create a new row with:
   - id: [user ID from step 3]
   - email: [user's email]
   - role: 'admin'
   - store_id: [ID of the main store or NULL for system admin]
   - full_name: [user's full name]

### 2. Create Stores
1. As an admin user, navigate to the Stores management page
2. Create stores with names and locations

### 3. Assign Users to Stores
1. As an admin user, navigate to the User Management page
2. Assign existing users to specific stores

## Key Features Overview

### For Admin Users
- **Product Management**: Add/edit products across all stores
- **PO Review**: Review and approve purchase orders from stores
- **User Management**: Assign users to stores
- **Dashboard**: View system-wide analytics

### For Store Users
- **Inventory Management**: View and update store-specific inventory
- **Purchase Orders**: Request items from headquarters
- **POS System**: Process sales with customer selection and credit options
- **Sales Tracking**: View store-specific sales data

## API Key Security
- Ensure all hardcoded API keys in `lib/supabase/client.ts` and `lib/supabase/server.ts` are replaced with environment variables
- Never commit `.env.local` file to version control
- Use proper RLS policies in Supabase to ensure data isolation

## Common Operations

### Processing a Purchase Order
1. Store user creates a purchase order requesting items
2. Admin user reviews and approves quantities
3. Admin marks order as shipped
4. Store user processes GRN when items arrive, updating inventory

### Processing a Sale
1. Store user selects customer (optional)
2. Add items to the cart
3. Select payment type (cash, credit, etc.)
4. Complete the transaction, updating inventory

### Credit Sales
1. Select customer
2. Add items to cart
3. Choose "Credit" as payment type
4. System automatically updates customer's total_credit_due

## Troubleshooting

### Build Issues
- Ensure all dependencies are installed: `npm install`
- Check that `@supabase/ssr` and `lucide-react` are installed
- Verify environment variables are properly set

### RLS Policy Issues
- Verify all queries pass the correct store_id
- Ensure user profiles are properly linked to stores
- Check that RLS policies are enabled on all tables

### Image Upload Issues
- Verify the 'products' storage bucket exists in Supabase
- Check that the user has permission to upload to the bucket
- Ensure image file size is within limits