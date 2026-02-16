import { createClient } from '@/lib/supabase/server';
import { NextRequest } from 'next/server';
import { validateEndDaySale } from '@/lib/end-day-sales-validation';

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    // Get session to check user role
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check user role and store
    const { data: profile } = await supabase
      .from('profiles')
      .select('role, store_id')
      .eq('id', user.id)
      .single();

    if (!profile) {
      return Response.json({ error: 'Profile not found' }, { status: 404 });
    }

    // Build query based on user role
    let query = supabase
      .from('end_day_sales')
      .select(`
        *,
        store:stores!store_id(name),
        user:profiles!user_id(full_name),
        forwarded_to_store:stores!forwarded_to_store_id(name),
        reviewed_by_user:profiles!reviewed_by(full_name)
      `)
      .order('created_at', { ascending: false });

    if (profile.role === 'admin') {
      // Admin should only see records that are meant for them:
      // 1. Records that have no forwarding rules from the originating store (direct to admin) - status 'draft'
      // 2. Records that have been forwarded and are awaiting admin review - status 'forwarded'/'received' with no further destination
      // 3. Records that have been marked as reviewed - status 'reviewed'
      
      // We'll construct a complex query to get only the records that are at admin's level
      // This includes:
      // - Records with no forwarding destination (direct to admin) regardless of status
      // - Records that have been forwarded but have no further forwarding rules
      // - Records that have been reviewed
      
      // For now, let's simplify and show only records that are either:
      // - Draft status (direct to admin)
      // - Forwarded/received to a store that has no further forwarding rules
      // - Already reviewed
      // query = query.or(`status.eq.reviewed,forwarded_to_store_id.is.null`);
    } else {
      // Store users can see their own store's records and received records
      query = query.or(`store_id.eq.${profile.store_id},forwarded_to_store_id.eq.${profile.store_id}`);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching end day sales:', error);
      return Response.json({ error: error.message }, { status: 500 });
    }

    return Response.json(data);
  } catch (error) {
    console.error('Unexpected error in GET /api/end-day-sales:', error);
    return Response.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    // Get session to check user role
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check user role and store
    const { data: profile } = await supabase
      .from('profiles')
      .select('role, store_id')
      .eq('id', user.id)
      .single();

    if (!profile) {
      return Response.json({ error: 'Profile not found' }, { status: 404 });
    }

    const body = await request.json();
    const {
      date_submitted,
      total_sales_amount = 0,
      total_transactions = 0,
      cash_sales_amount = 0,
      credit_sales_amount = 0,
      bank_sales_amount = 0,
      sales_breakdown,
      notes
    } = body;

    // Calculate the total based on individual amounts to ensure consistency
    const calculatedTotal = cash_sales_amount + credit_sales_amount + bank_sales_amount;

    // Validate the input data
    const validationErrors = validateEndDaySale({
      date_submitted,
      total_sales_amount: calculatedTotal, // Use calculated total
      total_transactions,
      cash_sales_amount,
      credit_sales_amount,
      bank_sales_amount,
      sales_breakdown,
      notes
    });

    if (validationErrors.length > 0) {
      return Response.json({ error: 'Validation failed', details: validationErrors }, { status: 400 });
    }

    // Check if this store has forwarding rules - if not, it goes directly to admin
    let finalStatus = 'draft';
    let forwardedToStoreId = null;
    
    const { data: forwardingRule } = await supabase
      .from('store_forwarding_rules')
      .select('destination_store_id')
      .eq('source_store_id', profile.store_id)
      .eq('is_active', true)
      .single();

    if (forwardingRule) {
      // Store has forwarding rules, so set to forwarded and assign destination
      finalStatus = 'forwarded';
      forwardedToStoreId = forwardingRule.destination_store_id;
    }
    // If no forwarding rule exists, the sale stays as 'draft' and will be visible to admin directly

    // Insert new end day sale record
    const { data, error } = await supabase
      .from('end_day_sales')
      .insert([{
        store_id: profile.store_id,
        user_id: user.id,
        date_submitted,
        total_sales_amount: calculatedTotal, // Use calculated total
        total_transactions,
        cash_sales_amount,
        credit_sales_amount,
        bank_sales_amount,
        sales_breakdown: sales_breakdown || {},
        notes: notes || '',
        status: finalStatus,
        forwarded_to_store_id: forwardedToStoreId
      }])
      .select()
      .single();

    if (error) {
      console.error('Error inserting end day sale:', error);
      return Response.json({ error: error.message }, { status: 500 });
    }

    return Response.json(data);
  } catch (error) {
    console.error('Unexpected error in POST /api/end-day-sales:', error);
    return Response.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    // Get session to check user role
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check user role and store
    const { data: profile } = await supabase
      .from('profiles')
      .select('role, store_id')
      .eq('id', user.id)
      .single();

    if (!profile) {
      return Response.json({ error: 'Profile not found' }, { status: 404 });
    }

    const body = await request.json();
    const { id, action, ...updateData } = body;

    if (!id) {
      return Response.json({ error: 'Record ID is required' }, { status: 400 });
    }

    // Get the current record to check permissions
    const { data: currentRecord } = await supabase
      .from('end_day_sales')
      .select('store_id, status, forwarded_to_store_id, total_sales_amount, total_transactions, cash_sales_amount, credit_sales_amount, bank_sales_amount')
      .eq('id', id)
      .single();

    if (!currentRecord) {
      return Response.json({ error: 'Record not found' }, { status: 404 });
    }

    // Check permissions based on action
    if (action === 'forward') {
      // Only store users can forward their own records or records sent to them
      if (profile.role !== 'admin' && 
          currentRecord.store_id !== profile.store_id && 
          currentRecord.forwarded_to_store_id !== profile.store_id) {
        return Response.json({ error: 'Forbidden' }, { status: 403 });
      }

      // Find applicable forwarding rule - check if the current store has a rule to forward to another store
      let destinationStoreId = null;
      
      // If the current record is already forwarded to this store, find the next rule for this store
      if (currentRecord.forwarded_to_store_id === profile.store_id) {
        // This store received the sale, now find where to forward it next
        const { data: forwardingRule } = await supabase
          .from('store_forwarding_rules')
          .select('destination_store_id')
          .eq('source_store_id', profile.store_id)  // Current store is now the source
          .eq('is_active', true)
          .single();

        if (!forwardingRule) {
          // If no further forwarding rule exists, default to admin (we'll use a special admin store ID)
          // For now, we'll return an error indicating no further forwarding is possible
          return Response.json({ error: 'No further forwarding rule found for this store' }, { status: 400 });
        }
        
        destinationStoreId = forwardingRule.destination_store_id;
      } else {
        // This is the original store forwarding the sale for the first time
        const { data: forwardingRule } = await supabase
          .from('store_forwarding_rules')
          .select('destination_store_id')
          .eq('source_store_id', currentRecord.store_id)
          .eq('is_active', true)
          .single();

        if (!forwardingRule) {
          return Response.json({ error: 'No active forwarding rule found for this store' }, { status: 400 });
        }
        
        destinationStoreId = forwardingRule.destination_store_id;
      }

      // Update record to forwarded status
      const { data, error } = await supabase
        .from('end_day_sales')
        .update({
          status: 'forwarded',
          forwarded_to_store_id: destinationStoreId,
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        console.error('Error updating end day sale for forwarding:', error);
        return Response.json({ error: error.message }, { status: 500 });
      }

      return Response.json(data);
    } else if (action === 'receive') {
      // Only store users can receive records sent to their store
      if (profile.role !== 'admin' && currentRecord.forwarded_to_store_id !== profile.store_id) {
        return Response.json({ error: 'Forbidden' }, { status: 403 });
      }

      // Update record to received status
      const { data, error } = await supabase
        .from('end_day_sales')
        .update({
          status: 'received',
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        console.error('Error updating end day sale for receiving:', error);
        return Response.json({ error: error.message }, { status: 500 });
      }

      return Response.json(data);
    } else if (action === 'review') {
      // Only admin can review records
      if (profile.role !== 'admin') {
        return Response.json({ error: 'Forbidden' }, { status: 403 });
      }

      // Update record to reviewed status
      const { data, error } = await supabase
        .from('end_day_sales')
        .update({
          status: 'reviewed',
          reviewed_at: new Date().toISOString(),
          reviewed_by: user.id,
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        console.error('Error updating end day sale for review:', error);
        return Response.json({ error: error.message }, { status: 500 });
      }

      return Response.json(data);
    } else {
      // Standard update - validate if it's end day sale data
      if (updateData.date_submitted !== undefined) {
        // Calculate total if amounts are being updated
        const cashAmount = updateData.cash_sales_amount !== undefined ? updateData.cash_sales_amount : currentRecord.cash_sales_amount;
        const creditAmount = updateData.credit_sales_amount !== undefined ? updateData.credit_sales_amount : currentRecord.credit_sales_amount;
        const bankAmount = updateData.bank_sales_amount !== undefined ? updateData.bank_sales_amount : currentRecord.bank_sales_amount;
        const calculatedTotal = cashAmount + creditAmount + bankAmount;
        
        const validationErrors = validateEndDaySale({
          date_submitted: updateData.date_submitted,
          total_sales_amount: calculatedTotal, // Use calculated total
          total_transactions: updateData.total_transactions || currentRecord.total_transactions,
          cash_sales_amount: cashAmount,
          credit_sales_amount: creditAmount,
          bank_sales_amount: bankAmount,
          sales_breakdown: updateData.sales_breakdown,
          notes: updateData.notes
        });

        if (validationErrors.length > 0) {
          return Response.json({ error: 'Validation failed', details: validationErrors }, { status: 400 });
        }
        
        // Update the calculated total in the update data
        updateData.total_sales_amount = calculatedTotal;
      }

      // Apply the update
      const { data, error } = await supabase
        .from('end_day_sales')
        .update({
          ...updateData,
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        console.error('Error updating end day sale:', error);
        return Response.json({ error: error.message }, { status: 500 });
      }

      return Response.json(data);
    }
  } catch (error) {
    console.error('Unexpected error in PUT /api/end-day-sales:', error);
    return Response.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}