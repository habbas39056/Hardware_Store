"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

type FormState = {
  errors?: {
    name?: string[];
    phone?: string[];
    email?: string[];
    address?: string[];
  };
  message?: string;
};

interface EditVendorFormProps {
  vendor: any;
  // We receive the action from the server page to break circular dependencies
  updateVendorAction: (vendorId: string, input: any) => Promise<any>;
}

function SubmitButton() {
  return (
    <Button
      type="submit"
      className="w-full bg-slate-900 hover:bg-slate-800 text-white py-3 rounded-xl font-bold uppercase tracking-wide transition-all active:scale-[0.98]"
    >
      Update Vendor
    </Button>
  );
}

export function EditVendorForm({
  vendor,
  updateVendorAction: serverAction,
}: EditVendorFormProps) {
  // 1. Define the handler function ABOVE the hook
  async function handleSubmit(
    prevState: FormState,
    formData: FormData,
  ): Promise<FormState> {
    const vendorId = formData.get("vendor_id") as string;
    const name = formData.get("name") as string;
    const phone = formData.get("phone") as string;
    const email = formData.get("email") as string;
    const address = formData.get("address") as string;
    const balanceStr = formData.get("balance") as string;
    const balance = balanceStr ? parseFloat(balanceStr) : undefined;

    // Validation
    if (!name || name.trim().length === 0) {
      return {
        errors: { name: ["Vendor name is required"] },
        message: "Validation failed",
      };
    }

    try {
      const input = {
        name: name.trim(),
        phone: phone || null,
        email: email || null,
        address: address || null,
        balance: !isNaN(balance!) ? balance : 0,
      };

      // 2. Execute the action passed from props
      await serverAction(vendorId, input);

      return {
        errors: {},
        message: "Vendor updated successfully!",
      };
    } catch (error) {
      return {
        errors: {},
        message:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred",
      };
    }
  }

  // 3. Initialize the hook with the function defined above
  const [state, formAction] = useActionState(handleSubmit, {
    errors: {},
    message: "",
  });

  return (
    <div className="bg-slate-50 rounded-2xl p-6 border-2 border-slate-100">
      <form action={formAction}>
        <input type="hidden" name="vendor_id" value={vendor.id} />

        <div className="space-y-4">
          {/* Status Message Display */}
          {state?.message && (
            <div
              className={`p-3 rounded-lg text-sm font-bold text-center ${
                state.message.includes("successfully")
                  ? "bg-green-100 text-green-700"
                  : "bg-red-100 text-red-700"
              }`}
            >
              {state.message}
            </div>
          )}

          <div>
            <Label
              htmlFor="name"
              className="font-bold text-slate-700 uppercase tracking-wider mb-2 block"
            >
              Vendor Name *
            </Label>
            <Input
              id="name"
              name="name"
              defaultValue={vendor.name}
              className={`w-full px-4 py-3 border-2 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold uppercase ${
                state?.errors?.name ? "border-red-500" : "border-slate-200"
              }`}
              required
            />
            {state?.errors?.name && (
              <p className="text-red-500 text-xs font-bold mt-1 uppercase italic">
                {state.errors.name[0]}
              </p>
            )}
          </div>

          <div>
            <Label
              htmlFor="phone"
              className="font-bold text-slate-700 uppercase tracking-wider mb-2 block"
            >
              Phone Number
            </Label>
            <Input
              id="phone"
              name="phone"
              type="tel"
              defaultValue={vendor.phone || ""}
              className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold"
            />
          </div>

          <div>
            <Label
              htmlFor="email"
              className="font-bold text-slate-700 uppercase tracking-wider mb-2 block"
            >
              Email
            </Label>
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={vendor.email || ""}
              className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold lowercase"
            />
          </div>

          <div>
            <Label
              htmlFor="balance"
              className="font-bold text-slate-700 uppercase tracking-wider mb-2 block"
            >
              Balance (Rs)
            </Label>
            <Input
              id="balance"
              name="balance"
              type="number"
              step="0.01"
              defaultValue={vendor.balance || 0}
              className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold"
            />
          </div>

          <div>
            <Label
              htmlFor="address"
              className="font-bold text-slate-700 uppercase tracking-wider mb-2 block"
            >
              Address
            </Label>
            <Textarea
              id="address"
              name="address"
              defaultValue={vendor.address || ""}
              className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold"
              rows={2}
            />
          </div>

          <SubmitButton />
        </div>
      </form>
    </div>
  );
}
