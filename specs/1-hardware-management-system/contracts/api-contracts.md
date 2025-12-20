# API Contracts: Multi-Store Hardware Management System

## Server Actions

### Product Management

#### addProduct(formData: FormData)
- **Purpose**: Add a new product to the store inventory
- **Input**: FormData with name, cost_price, selling_price, current_stock, image file
- **Output**: { success: boolean, message?: string, error?: any }
- **Authorization**: Admin role required
- **Side Effects**: Creates product record, uploads image to storage

#### updateProduct(formData: FormData)
- **Input**: FormData with product ID and updated fields
- **Output**: { success: boolean, message?: string, error?: any }
- **Authorization**: Admin role required
- **Side Effects**: Updates product record

### Purchase Order Management

#### createPO(formData: FormData)
- **Purpose**: Create a new purchase order requesting items
- **Input**: FormData with item details
- **Output**: { success: boolean, message?: string, error?: any }
- **Authorization**: Store user role required
- **Side Effects**: Creates purchase order and items, sets status to 'pending'

#### updatePOStatus(formData: FormData)
- **Purpose**: Update purchase order status (admin review)
- **Input**: FormData with poId and status
- **Output**: { success: boolean, message?: string, error?: any }
- **Authorization**: Admin role required
- **Side Effects**: Updates PO status, may update approved quantities

### Goods Received Notes (GRN)

#### processGRN(poId: string, receivedItems: Array<{itemId: string, receivedQty: number}>)
- **Purpose**: Process received shipment and update inventory
- **Input**: Purchase order ID and received quantities
- **Output**: { success: boolean, message?: string, error?: any }
- **Authorization**: Store user role required
- **Side Effects**: Creates GRN record, updates received quantities, increases product stock, updates PO status

### Sales Processing

#### processSale(storeId: string, cart: Array<{product_id: string, qty: number, price: number}>, total: number, customerId?: string, paymentType?: string)
- **Purpose**: Process a sales transaction
- **Input**: Store ID, cart items, total amount, optional customer ID and payment type
- **Output**: { success: boolean, message?: string, error?: any, saleId?: string }
- **Authorization**: Store user role required
- **Side Effects**: Creates sale and sale items, updates inventory, updates customer credit if applicable

### Customer Management

#### createCustomer(formData: FormData)
- **Input**: FormData with customer details
- **Output**: { success: boolean, message?: string, error?: any }
- **Authorization**: Store user role required
- **Side Effects**: Creates customer record

#### updateCustomerCredit(customerId: string, amount: number)
- **Purpose**: Update customer credit balance
- **Input**: Customer ID and amount to add
- **Output**: { success: boolean, message?: string, error?: any }
- **Authorization**: Store user role required
- **Side Effects**: Updates customer total_credit_due

### User Management

#### assignStoreToUser(userId: string, storeId: string)
- **Purpose**: Assign a user to a specific store
- **Input**: User ID and store ID
- **Output**: { success: boolean, message?: string, error?: any }
- **Authorization**: Admin role required
- **Side Effects**: Updates user profile store assignment