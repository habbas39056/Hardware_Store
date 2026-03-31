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
    <div className="max-w-4xl mx-auto p-4 md:p-8">
      <h1 className="text-2xl md:text-3xl font-black mb-6 md:mb-8 uppercase tracking-tight">Manage Stores</h1>

      {/* --- CREATE STORE FORM --- */}
      <div className="bg-white p-4 md:p-6 rounded-2xl shadow-sm mb-8 md:mb-10 border-2 border-slate-100">
        <h2 className="text-lg md:text-xl font-black mb-4 uppercase text-slate-400 tracking-widest leading-none">Add New Store</h2>
        <form action={createStore} className="flex flex-col md:flex-row gap-4 items-stretch md:items-end">
          <div className="flex-1">
            <label className="block text-[10px] font-black uppercase text-slate-500 mb-2 tracking-widest leading-none">
              Store Name
            </label>
            <input
              name="name"
              type="text"
              placeholder="e.g. Downtown Branch"
              className="w-full border-2 border-slate-100 p-3 rounded-xl focus:border-blue-500 outline-none font-bold text-sm bg-slate-50"
              required
            />
          </div>
          <div className="flex-1">
            <label className="block text-[10px] font-black uppercase text-slate-500 mb-2 tracking-widest leading-none">
              Location
            </label>
            <input
              name="location"
              type="text"
              placeholder="e.g. New York, NY"
              className="w-full border-2 border-slate-100 p-3 rounded-xl focus:border-blue-500 outline-none font-bold text-sm bg-slate-50"
            />
          </div>
          <button className="bg-black text-white px-6 py-3 rounded-xl font-black uppercase tracking-widest hover:bg-slate-800 transition-all text-xs">
            Create
          </button>
        </form>
      </div>

      {/* --- STORES LIST --- */}
      <div className="grid gap-4">
        {stores?.map((store) => (
          <div
            key={store.id}
            className="bg-white p-4 md:p-5 rounded-2xl shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center border-2 border-slate-100 gap-4"
          >
            <div>
              <h3 className="font-black text-lg uppercase tracking-tight leading-none mb-1">{store.name}</h3>
              <p className="text-slate-400 font-bold text-xs uppercase tracking-wider">{store.location || 'No Location'}</p>
            </div>
            <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
              <span className="text-[10px] font-mono bg-slate-50 border-2 border-slate-100 px-2 py-1 rounded-lg text-slate-400 font-bold">
                ID: {store.id.slice(0, 8)}
              </span>
              {/* We will add an 'Edit' button later */}
            </div>
          </div>
        ))}

        {stores?.length === 0 && (
          <div className="text-center py-20 bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200">
            <p className="text-slate-400 font-black uppercase tracking-widest">
              No stores found.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
