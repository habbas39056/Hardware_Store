'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

export async function approveSaleByCashier(saleId: string, userId: string) {
  const supabase = await createClient();

  try {
    // Check if there's already a cashier approval for this sale
    const { data: existingApproval } = await supabase
      .from('sale_approvals')
      .select('*')
      .eq('sale_id', saleId)
      .eq('approver_type', 'cashier')
      .single();

    let approvalId;
    if (existingApproval) {
      // Update existing approval
      const { error: updateError } = await supabase
        .from('sale_approvals')
        .update({
          approval_status: 'approved',
          approved_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq('id', existingApproval.id);

      if (updateError) throw new Error(updateError.message);
      approvalId = existingApproval.id;
    } else {
      // Create new approval record
      const { data: newApproval, error: insertError } = await supabase
        .from('sale_approvals')
        .insert({
          sale_id: saleId,
          approver_type: 'cashier',
          approver_id: userId,
          approval_status: 'approved',
          approved_at: new Date().toISOString()
        })
        .select()
        .single();

      if (insertError) throw new Error(insertError.message);
      approvalId = newApproval.id;
    }

    revalidatePath(`/cashier-sales/view/${saleId}`);
    revalidatePath('/cashier-dashboard');
    revalidatePath('/cashier-sales');

    return { success: true, approvalId };
  } catch (error) {
    console.error('Cashier approval error:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
  }
}

export async function rejectSaleByCashier(saleId: string, userId: string) {
  const supabase = await createClient();

  try {
    // Check if there's already a cashier approval for this sale
    const { data: existingApproval } = await supabase
      .from('sale_approvals')
      .select('*')
      .eq('sale_id', saleId)
      .eq('approver_type', 'cashier')
      .single();

    if (existingApproval) {
      // Update existing approval
      const { error: updateError } = await supabase
        .from('sale_approvals')
        .update({
          approval_status: 'rejected',
          approved_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq('id', existingApproval.id);

      if (updateError) throw new Error(updateError.message);
    } else {
      // Create new rejection record
      const { error: insertError } = await supabase
        .from('sale_approvals')
        .insert({
          sale_id: saleId,
          approver_type: 'cashier',
          approver_id: userId,
          approval_status: 'rejected',
          approved_at: new Date().toISOString()
        });

      if (insertError) throw new Error(insertError.message);
    }

    revalidatePath(`/cashier-sales/view/${saleId}`);
    revalidatePath('/cashier-dashboard');
    revalidatePath('/cashier-sales');

    return { success: true };
  } catch (error) {
    console.error('Cashier rejection error:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
  }
}

export async function approveSaleByWarehouse(saleId: string, userId: string) {
  const supabase = await createClient();

  try {
    // Check if there's already a warehouse approval for this sale
    const { data: existingApproval } = await supabase
      .from('sale_approvals')
      .select('*')
      .eq('sale_id', saleId)
      .eq('approver_type', 'warehouse')
      .single();

    if (existingApproval) {
      // Update existing approval
      const { error: updateError } = await supabase
        .from('sale_approvals')
        .update({
          approval_status: 'approved',
          approved_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq('id', existingApproval.id);

      if (updateError) throw new Error(updateError.message);
    } else {
      // Create new approval record
      const { error: insertError } = await supabase
        .from('sale_approvals')
        .insert({
          sale_id: saleId,
          approver_type: 'warehouse',
          approver_id: userId,
          approval_status: 'approved',
          approved_at: new Date().toISOString()
        });

      if (insertError) throw new Error(insertError.message);
    }

    revalidatePath(`/warehouse-sales/view/${saleId}`);
    revalidatePath('/warehouse-dashboard');
    revalidatePath('/warehouse-sales');

    return { success: true };
  } catch (error) {
    console.error('Warehouse approval error:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
  }
}

export async function rejectSaleByWarehouse(saleId: string, userId: string) {
  const supabase = await createClient();

  try {
    // Check if there's already a warehouse approval for this sale
    const { data: existingApproval } = await supabase
      .from('sale_approvals')
      .select('*')
      .eq('sale_id', saleId)
      .eq('approver_type', 'warehouse')
      .single();

    if (existingApproval) {
      // Update existing approval
      const { error: updateError } = await supabase
        .from('sale_approvals')
        .update({
          approval_status: 'rejected',
          approved_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq('id', existingApproval.id);

      if (updateError) throw new Error(updateError.message);
    } else {
      // Create new rejection record
      const { error: insertError } = await supabase
        .from('sale_approvals')
        .insert({
          sale_id: saleId,
          approver_type: 'warehouse',
          approver_id: userId,
          approval_status: 'rejected',
          approved_at: new Date().toISOString()
        });

      if (insertError) throw new Error(insertError.message);
    }

    revalidatePath(`/warehouse-sales/view/${saleId}`);
    revalidatePath('/warehouse-dashboard');
    revalidatePath('/warehouse-sales');

    return { success: true };
  } catch (error) {
    console.error('Warehouse rejection error:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
  }
}