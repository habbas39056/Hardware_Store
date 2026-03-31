import { createClient } from "@/lib/supabase/server";
import { updateUserStore } from "@/app/actions/user-actions";
import { Users, ShieldAlert } from "lucide-react";
import AddUserForm from "@/components/AddUserForm";

export default async function UserManagementPage() {
  const supabase = await createClient();

  // 1. Fetch Users
  const { data: users, error } = await supabase
    .from("profiles")
    .select("*")
    .order("email", { ascending: true });

  if (error) console.error("Error loading users:", error);

  // 2. Fetch Stores
  const { data: stores } = await supabase
    .from("stores")
    .select("id, name")
    .order("name", { ascending: true });

  return (
    <div className="max-w-[1600px] mx-auto p-4 md:p-8 bg-gray-50 min-h-screen">
      {/* HEADER SECTION */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8 md:mb-10 gap-6 border-b-2 border-gray-200 pb-6 md:pb-8">
        <div className="flex items-center gap-3 md:gap-4">
          <div className="bg-black text-white p-2 rounded-2xl shrink-0">
            <Users size={32} className="md:size-12" strokeWidth={3} />
          </div>
          <div>
            <h1 className="text-3xl md:text-5xl font-black text-black uppercase tracking-tight leading-none">
              User Manager
            </h1>
            <p className="text-slate-400 font-bold mt-1 text-sm md:text-lg uppercase tracking-wide">
              Roles & access control
            </p>
          </div>
        </div>

        {/* ADD USER COMPONENT */}
        <div className="w-full lg:w-auto">
          <AddUserForm stores={stores || []} />
        </div>
      </div>

      <div className="bg-white rounded-3xl overflow-hidden border-2 border-slate-100 shadow-sm">
        {/* --- TABLE HEADER (Updated Grid) --- */}
        <div className="hidden lg:grid grid-cols-14 bg-slate-50 p-6 border-b-2 border-slate-100">
          <div className="col-span-3 font-black text-slate-400 uppercase tracking-widest text-[10px]">
            User Identity
          </div>
          <div className="col-span-3 font-black text-slate-400 uppercase tracking-widest text-[10px]">
            Display Name
          </div>
          <div className="col-span-1 font-black text-slate-400 uppercase tracking-widest text-[10px]">
            Role
          </div>
          <div className="col-span-2 font-black text-slate-400 uppercase tracking-widest text-[10px]">
            Store
          </div>
          <div className="col-span-4 font-black text-slate-400 uppercase tracking-widest text-[10px] text-center">
            Warehouse Capacity
          </div>
          <div className="col-span-1 font-black text-slate-400 uppercase tracking-widest text-[10px] text-center">
            Actions
          </div>
        </div>

        {/* --- TABLE BODY --- */}
        <div className="divide-y divide-slate-100">
          {users?.map((user) => (
            <form
              key={user.id}
              action={updateUserStore}
              className="grid grid-cols-1 lg:grid-cols-14 p-4 md:p-6 items-center hover:bg-slate-50/50 transition-colors gap-6 lg:gap-0"
            >
              <input type="hidden" name="userId" value={user.id} />

              {/* Column 1: Email & ID */}
              <div className="col-span-1 lg:col-span-3 overflow-hidden">
                <div
                  className="text-base md:text-lg font-black text-slate-900 truncate uppercase tracking-tight"
                  title={user.email}
                >
                  {user.email || "No Email"}
                </div>
                <div className="text-[10px] font-bold text-slate-400 font-mono mt-1 uppercase tracking-widest">
                  ID: {user.id.slice(0, 8)}
                </div>
              </div>

              {/* Column 2: Display Name */}
              <div className="col-span-1 lg:col-span-3 lg:pr-4">
                <label className="block lg:hidden text-[10px] font-black uppercase text-slate-400 mb-1 tracking-widest">Name</label>
                <input
                  type="text"
                  name="fullName"
                  defaultValue={user.full_name || ""}
                  placeholder="Enter Name..."
                  className="border-2 border-slate-100 rounded-xl p-3 w-full font-bold text-sm text-slate-900 focus:border-blue-500 outline-none bg-slate-50 transition-colors uppercase"
                />
              </div>

              {/* Column 3: Role */}
              <div className="col-span-1 lg:col-span-1 lg:pr-4">
                <label className="block lg:hidden text-[10px] font-black uppercase text-slate-400 mb-1 tracking-widest">Role</label>
                <select
                  name="role"
                  defaultValue={user.role || "store_user"}
                  className={`border-2 rounded-xl p-3 w-full font-black text-xs md:text-sm outline-none appearance-none cursor-pointer tracking-wider uppercase
                    ${
                      user.role === "admin"
                        ? "bg-purple-50 border-purple-100 text-purple-700"
                        : user.role === "cashier"
                        ? "bg-green-50 border-green-100 text-green-700"
                        : user.role === "warehouse"
                        ? "bg-orange-50 border-orange-100 text-orange-700"
                        : "bg-slate-50 border-slate-100 text-slate-900"
                    }
                  `}
                >
                  <option value="store_user">Store User</option>
                  <option value="cashier">Cashier</option>
                  <option value="warehouse">Warehouse</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              {/* Column 4: Store */}
              <div className="col-span-1 lg:col-span-2 lg:pr-4">
                <label className="block lg:hidden text-[10px] font-black uppercase text-slate-400 mb-1 tracking-widest">Store Assignment</label>
                <select
                  name="storeId"
                  defaultValue={user.store_id || "null"}
                  className="border-2 border-slate-100 rounded-xl p-3 bg-slate-50 w-full font-bold text-xs md:text-sm text-slate-900 outline-none cursor-pointer uppercase tracking-tight"
                >
                  <option value="null" className="text-slate-400">
                    -- No Store --
                  </option>
                  {stores?.map((store) => (
                    <option
                      key={store.id}
                      value={store.id}
                    >
                      {store.name}
                    </option>
                  ))}
                </select>
                {user.role === 'warehouse' && (
                  <p className="text-[10px] text-slate-400 font-bold mt-1 uppercase tracking-tighter">
                    Warehouse covers all stores
                  </p>
                )}
              </div>

              {/* Column 5: Capacity */}
              <div className="col-span-1 lg:col-span-4 lg:pr-4">
                {user.role === 'warehouse' ? (
                  <div className="flex items-center gap-3">
                    <div className="flex-1">
                      <label className="block lg:hidden text-[10px] font-black uppercase text-slate-400 mb-1 tracking-widest">Warehouse Capacity</label>
                      <input
                        type="number"
                        name="warehouseCapacity"
                        defaultValue={user.warehouse_capacity || ""}
                        min="0"
                        placeholder="Limit (pcs)"
                        className="border-2 border-slate-100 rounded-xl p-2.5 w-full font-black text-sm text-slate-900 outline-none bg-slate-50"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="hidden lg:block text-center text-slate-300 text-xs font-black uppercase tracking-widest">
                    N/A
                  </div>
                )}
              </div>

              {/* Column 6: Button */}
              <div className="col-span-1 lg:col-span-1 flex justify-center">
                <button className="bg-black hover:bg-slate-800 text-white px-6 py-3 rounded-xl font-black shadow-lg transition-all active:scale-95 w-full uppercase tracking-widest text-[10px]">
                  Save
                </button>
              </div>
            </form>
          ))}

          {(!users || users.length === 0) && (
            <div className="p-20 text-center bg-slate-50">
              <ShieldAlert className="w-16 h-16 text-slate-200 mx-auto mb-4" />
              <p className="text-lg font-black text-slate-400 uppercase tracking-widest">
                No users found.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
