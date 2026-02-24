"use client";

import { useFormState, useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import Link from "next/link";

type FormState = {
  errors?: {
    name?: string[];
    phone?: string[];
    email?: string[];
    address?: string[];
  };
  message?: string;
};

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      disabled={pending}
      className="bg-slate-900 hover:bg-slate-800 text-white px-6 py-3 rounded-xl font-bold uppercase tracking-wide flex-1"
    >
      {pending ? "Creating..." : "Create Vendor"}
    </Button>
  );
}

export function CreateVendorForm({
  createVendorAction,
}: {
  createVendorAction: (prevState: FormState | undefined, formData: FormData) => Promise<FormState>;
}) {
  const [state, formAction] = useFormState(createVendorAction, {});
  const [balance, setBalance] = useState<string>("0");

  return (
    <div className="bg-white rounded-3xl border-2 border-slate-100 p-8">
      <form action={formAction}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div>
            <Label htmlFor="name" className="font-bold text-slate-700 uppercase tracking-wider mb-2 block">
              Vendor Name *
            </Label>
            <Input
              id="name"
              name="name"
              type="text"
              placeholder="Enter vendor name"
              className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold uppercase"
              required
            />
            <div id="name-error" aria-live="polite" aria-atomic="true">
              {state.errors?.name &&
                state.errors.name.map((error: string) => (
                  <p className="mt-2 text-sm text-red-500" key={error}>
                    {error}
                  </p>
                ))}
            </div>
          </div>

          <div>
            <Label htmlFor="phone" className="font-bold text-slate-700 uppercase tracking-wider mb-2 block">
              Phone Number
            </Label>
            <Input
              id="phone"
              name="phone"
              type="tel"
              placeholder="Enter phone number"
              className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold"
            />
            <div id="phone-error" aria-live="polite" aria-atomic="true">
              {state.errors?.phone &&
                state.errors.phone.map((error: string) => (
                  <p className="mt-2 text-sm text-red-500" key={error}>
                    {error}
                  </p>
                ))}
            </div>
          </div>

          <div>
            <Label htmlFor="email" className="font-bold text-slate-700 uppercase tracking-wider mb-2 block">
              Email
            </Label>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="Enter email address"
              className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold lowercase"
            />
            <div id="email-error" aria-live="polite" aria-atomic="true">
              {state.errors?.email &&
                state.errors.email.map((error: string) => (
                  <p className="mt-2 text-sm text-red-500" key={error}>
                    {error}
                  </p>
                ))}
            </div>
          </div>

          <div>
            <Label htmlFor="balance" className="font-bold text-slate-700 uppercase tracking-wider mb-2 block">
              Starting Balance
            </Label>
            <Input
              id="balance"
              name="balance"
              type="number"
              defaultValue={balance}
              placeholder="0.00"
              step="0.01"
              className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold"
            />
            <p className="mt-1 text-sm text-slate-500">
              Amount you currently owe to this vendor (positive) or vendor owes you (negative)
            </p>
          </div>

          <div className="md:col-span-2">
            <Label htmlFor="address" className="font-bold text-slate-700 uppercase tracking-wider mb-2 block">
              Address
            </Label>
            <Textarea
              id="address"
              name="address"
              placeholder="Enter vendor address"
              className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold"
              rows={3}
            />
            <div id="address-error" aria-live="polite" aria-atomic="true">
              {state.errors?.address &&
                state.errors.address.map((error: string) => (
                  <p className="mt-2 text-sm text-red-500" key={error}>
                    {error}
                  </p>
                ))}
            </div>
          </div>

          {/* Hidden field for store_id - this should be populated server-side */}
          <input type="hidden" name="store_id" id="store_id" />
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <SubmitButton />
          <Button
            asChild
            variant="outline"
            className="border-2 border-slate-900 text-slate-900 hover:bg-slate-50 px-6 py-3 rounded-xl font-bold uppercase tracking-wide flex-1"
          >
            <Link href="/vendors">Cancel</Link>
          </Button>
        </div>

        {state.message && (
          <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-xl">
            <p className="text-green-800 font-bold">{state.message}</p>
          </div>
        )}
      </form>
    </div>
  );
}