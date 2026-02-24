import { createClient } from "@/lib/supabase/server";
import { createStore } from "@/app/actions/store-actions";

export default async function AdminStoresPage() {
  const supabase = await createClient();

  // Fetch all existing stores
  const { data: stores } = await supabase
    .from("stores")
    .select("*")
    .order("created_at", { ascending: false });

  return (
    <div className="max-w-4xl mx-auto p-8">
      <h1 className="text-3xl font-bold mb-8">Manage Stores</h1>

      {/* --- CREATE STORE FORM --- */}
      <div className="bg-white p-6 rounded-lg shadow mb-10 border border-gray-200">
        <h2 className="text-xl font-semibold mb-4">Add New Store</h2>
        <form action={createStore} className="flex gap-4 items-end">
          <div className="flex-1">
            <label className="block text-sm font-medium text-black-700 mb-1">
              Store Name
            </label>
            <input
              name="name"
              type="text"
              placeholder="e.g. Downtown Branch"
              className="w-full border p-2 rounded"
              required
            />
          </div>
          <div className="flex-1">
            <label className="block text-sm font-medium text-black-700 mb-1">
              Location
            </label>
            <input
              name="location"
              type="text"
              placeholder="e.g. New York, NY"
              className="w-full border p-2 rounded"
            />
          </div>
          <button className="bg-blue-900 text-white px-6 py-2 rounded font-bold hover:bg-blue-800">
            Create
          </button>
        </form>
      </div>

      {/* --- STORES LIST --- */}
      <div className="grid gap-4">
        {stores?.map((store) => (
          <div
            key={store.id}
            className="bg-white p-4 rounded-lg shadow flex justify-between items-center"
          >
            <div>
              <h3 className="font-bold text-lg">{store.name}</h3>
              <p className="text-black-500 text-sm">{store.location}</p>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-xs font-mono bg-gray-100 p-1 rounded">
                ID: {store.id}
              </span>
              {/* We will add an 'Edit' button later */}
            </div>
          </div>
        ))}

        {stores?.length === 0 && (
          <p className="text-center text-black-500 py-10">
            No stores found. Create one above!
          </p>
        )}
      </div>
    </div>
  );
}
