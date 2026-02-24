import { createVendorFromFormData } from "@/app/actions/vendor-actions";
import { CreateVendorForm } from "./create-form";

export default function CreateVendorPage() {
  return (
    <div className="p-8 max-w-3xl mx-auto">
      <div className="mb-8">
        <h1 className="text-4xl font-black text-slate-900 uppercase tracking-tighter leading-none">
          Add New Vendor
        </h1>
        <p className="text-slate-600 mt-2">Create a new vendor account</p>
      </div>

      <CreateVendorForm createVendorAction={createVendorFromFormData} />
    </div>
  );
}