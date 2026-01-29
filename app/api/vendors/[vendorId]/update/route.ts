import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

export async function PUT(request: NextRequest, { params }: { params: Promise<{ vendorId: string }> }) {
  try {
    const formData = await request.formData();

    const supabase = await createClient();

    // Get the current user to verify authorization (only admin can update vendors)
    const { data: { user }, error: userError } = await supabase.auth.getUser();

    if (!user || userError) {
      return new Response(JSON.stringify({
        success: false,
        message: "User not authenticated"
      }), {
        status: 401,
        headers: {
          'Content-Type': 'application/json',
        },
      });
    }

    // Verify user is admin
    const resolvedParams = await params;
    const vendorId = resolvedParams.vendorId;

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profileError || !profile || profile.role !== "admin") {
      return new Response(JSON.stringify({
        success: false,
        message: "Unauthorized to update vendor - admin access required"
      }), {
        status: 403,
        headers: {
          'Content-Type': 'application/json',
        },
      });
    }

    const name = formData.get("name") as string;
    const phone = formData.get("phone") as string;
    const email = formData.get("email") as string;
    const address = formData.get("address") as string;
    const balanceStr = formData.get("balance") as string;
    const balance = balanceStr ? parseFloat(balanceStr) : undefined;

    // Validate required fields
    const errors: any = {};

    if (!name || name.trim().length === 0) {
      errors.name = ["Vendor name is required"];
    }

    if (Object.keys(errors).length > 0) {
      return new Response(JSON.stringify({
        success: false,
        errors,
        message: "Validation failed"
      }), {
        status: 400,
        headers: {
          'Content-Type': 'application/json',
        },
      });
    }

    try {
      const updateData: any = {
        name: name.trim(),
      };

      if (phone !== undefined) updateData.phone = phone || null;
      if (email !== undefined) updateData.email = email || null;
      if (address !== undefined) updateData.address = address || null;
      if (balance !== undefined && !isNaN(balance)) updateData.balance = balance;

      const { error } = await supabase
        .from("vendors")
        .update(updateData)
        .eq("id", vendorId);

      if (error) {
        throw new Error(error.message);
      }

      // Revalidate the vendor page
      revalidatePath(`/admin-vendors/${vendorId}`);

      return new Response(JSON.stringify({
        success: true,
        message: "Vendor updated successfully"
      }), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
        },
      });
    } catch (error) {
      console.error("Error updating vendor:", error);
      return new Response(JSON.stringify({
        success: false,
        message: "Failed to update vendor: " + (error instanceof Error ? error.message : "Unknown error")
      }), {
        status: 500,
        headers: {
          'Content-Type': 'application/json',
        },
      });
    }
  } catch (error) {
    console.error('Error updating vendor:', error);
    return new Response(JSON.stringify({
      success: false,
      message: error instanceof Error ? error.message : 'An unknown error occurred'
    }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }
}