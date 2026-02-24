import { NextRequest } from 'next/server';
import { updateVendor } from '@/app/actions/admin-vendor-actions';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const formData = await request.formData();

    const { id } = await params;
    const vendorId = id;
    const name = formData.get("name") as string;
    const phone = formData.get("phone") as string;
    const email = formData.get("email") as string;
    const address = formData.get("address") as string;
    const balanceStr = formData.get("balance") as string;
    const balance = balanceStr ? parseFloat(balanceStr) : undefined;

    const input = {
      name,
      phone: phone || undefined,
      email: email || undefined,
      address: address || undefined,
      balance: balance !== undefined ? balance : undefined
    };

    await updateVendor(vendorId, input);

    // Revalidate the vendor page
    revalidatePath(`/admin-vendors/${vendorId}`);

    // Redirect back to the vendor page
    redirect(`/admin-vendors/${vendorId}`);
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