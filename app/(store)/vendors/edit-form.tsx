"use client";

import { useFormState, useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { updateVendor } from "@/app/actions/update-vendor";

type FormState = {
  errors: {
    name?: string[];
    phone?: string[];
    email?: string[];
    address?: string[];
  };
  message: string;
};

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      disabled={pending}
      className="w-full bg-slate-900 hover:bg-slate-800 text-white py-3 rounded-xl font-bold uppercase tracking-wide"
    >
      {pending ? "Updating..." : "Update Vendor"}
    </Button>
  );
}

export function EditVendorForm({ vendor }: { vendor: any }) {
  const initialState: FormState = {
    errors: {},
    message: "",
  };

  const updateVendorWrapper = async (prevState: FormState, formData: FormData) => {
    try {
      // Add the vendor ID to the form data since it's not included in the form
      formData.append("vendor_id", vendor.id);

      // Call the server action with the form data
      const result = await updateVendor(formData);

      // Return the result in the expected format for useFormState
      return {
        errors: result.errors || {},
        message: result.message || ""
      };
    } catch (error) {
      console.error("Error updating vendor:", error);
      return {
        errors: {},
        message: error instanceof Error ? error.message : "An error occurred while updating the vendor"
      };
    }
  };

  const [state, formAction] = useFormState(updateVendorWrapper, initialState);
  const [balance, setBalance] = useState<string>(vendor.balance?.toString() || "0");

  return (
    <div className="bg-slate-50 rounded-2xl p-6 border-2 border-slate-100">
      <form action={formAction}>
        <input type="hidden" name="vendor_id" value={vendor.id} />
        <div className="space-y-4">
          <div>
            <Label htmlFor="name" className="font-bold text-slate-700 uppercase tracking-wider mb-2 block">
              Vendor Name *
            </Label>
            <Input
              id="name"
              name="name"
              type="text"
              defaultValue={vendor.name}
              className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold uppercase"
              required
            />
          </div>

          <div>
            <Label htmlFor="phone" className="font-bold text-slate-700 uppercase tracking-wider mb-2 block">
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
            <Label htmlFor="email" className="font-bold text-slate-700 uppercase tracking-wider mb-2 block">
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
            <Label htmlFor="balance" className="font-bold text-slate-700 uppercase tracking-wider mb-2 block">
              Balance
            </Label>
            <Input
              id="balance"
              name="balance"
              type="number"
              value={balance}
              onChange={(e) => setBalance(e.target.value)}
              placeholder="0.00"
              step="0.01"
              className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold"
            />
            <p className="mt-1 text-sm text-slate-500">
              Amount you owe to vendor (positive) or vendor owes you (negative)
            </p>
          </div>

          <div>
            <Label htmlFor="address" className="font-bold text-slate-700 uppercase tracking-wider mb-2 block">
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