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
    <div className="max-w-[1600px] mx-auto p-8 bg-white min-h-screen">
      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-6 border-b-2 border-gray-100 pb-8">
        <div>
          <h1 className="text-5xl font-black text-black flex items-center gap-4 tracking-tight">
            <Users className="w-12 h-12 text-black" />
            USER MANAGER
          </h1>
          <p className="text-gray-500 font-medium mt-2 text-lg">
            Manage access, roles, and store assignments.
          </p>
        </div>

        {/* ADD USER COMPONENT */}
        <AddUserForm stores={stores || []} />
      </div>

      <div className="bg-white rounded-xl overflow-hidden border-2 border-gray-200 shadow-xl">
        {/* --- TABLE HEADER (Updated Grid) --- */}
        <div className="hidden md:grid grid-cols-14 bg-gray-100 p-6 border-b-2 border-gray-200">
          <div className="col-span-3 font-black text-black uppercase tracking-widest text-sm">
            User Identity
          </div>
          <div className="col-span-3 font-black text-black uppercase tracking-widest text-sm">
            Display Name
          </div>
          <div className="col-span-1 font-black text-black uppercase tracking-widest text-sm">
            Role
          </div>
          <div className="col-span-2 font-black text-black uppercase tracking-widest text-sm">
            Assigned Store
          </div>
          <div className="col-span-4 font-black text-black uppercase tracking-widest text-sm text-center">
            Warehouse Capacity
          </div>
          <div className="col-span-1 font-black text-black uppercase tracking-widest text-sm text-center">
            Save
          </div>
        </div>

        {/* --- TABLE BODY --- */}
        <div className="divide-y-2 divide-gray-100">
          {users?.map((user) => (
            <form
              key={user.id}
              action={updateUserStore}
              className="grid grid-cols-1 md:grid-cols-14 p-6 items-center hover:bg-blue-50 transition-colors gap-4 md:gap-0"
            >
              <input type="hidden" name="userId" value={user.id} />

              {/* Column 1: Email & ID */}
              <div className="col-span-3 overflow-hidden pr-6">
                <div
                  className="text-lg font-extrabold text-black truncate"
                  title={user.email}
                >
                  {user.email || "No Email"}
                </div>
                <div className="text-xs font-bold text-gray-400 font-mono mt-1 uppercase tracking-wider">
                  ID: {user.id.slice(0, 8)}
                </div>
              </div>

              {/* Column 2: Display Name (New) */}
              <div className="col-span-3 pr-4">
                <input
                  type="text"
                  name="fullName"
                  defaultValue={user.full_name || ""}
                  placeholder="Enter Name..."
                  className="border-2 border-gray-300 rounded-lg p-3 w-full font-bold text-base text-gray-900 focus:ring-0 focus:border-black outline-none placeholder:text-gray-400 placeholder:font-medium transition-colors"
                />
              </div>

              {/* Column 3: Role */}
              <div className="col-span-1 pr-4">
                <select
                  name="role"
                  defaultValue={user.role || "store_user"}
                  className={`border-2 rounded-lg p-3 w-full font-bold text-sm focus:ring-0 focus:border-black outline-none appearance-none cursor-pointer
                    ${
                      user.role === "admin"
                        ? "bg-purple-100 border-purple-300 text-purple-900"
                        : user.role === "cashier"
                        ? "bg-green-100 border-green-300 text-green-900"
                        : user.role === "warehouse"
                        ? "bg-orange-100 border-orange-300 text-orange-900"
                        : "bg-white border-gray-300 text-gray-900"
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
              <div className="col-span-2 pr-4">
                <select
                  name="storeId"
                  defaultValue={user.store_id || "null"}
                  className="border-2 border-gray-300 rounded-lg p-3 bg-white w-full font-bold text-sm text-gray-900 focus:ring-0 focus:border-black outline-none cursor-pointer"
                >
                  <option value="null" className="text-gray-400 font-medium">
                    -- No Store --
                  </option>
                  {stores?.map((store) => (
                    <option
                      key={store.id}
                      value={store.id}
                      className="font-bold text-black"
                    >
                      {store.name}
                    </option>
                  ))}
                </select>
                {user.role === 'warehouse' && (
                  <p className="text-xs text-gray-500 mt-1">
                    Note: Warehouse users access all stores
                  </p>
                )}
              </div>

              {/* Column 5: Capacity for Warehouse Users */}
              <div className="col-span-4 pr-4">
                {user.role === 'warehouse' ? (
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                      Capacity (units)
                    </label>
                    <input
                      type="number"
                      name="warehouseCapacity"
                      defaultValue={user.warehouse_capacity || ""}
                      min="0"
                      placeholder="Capacity"
                      className="border-2 border-gray-300 rounded-lg p-2 w-full font-bold text-sm text-gray-900 focus:ring-0 focus:border-black outline-none"
                    />
                  </div>
                ) : (
                  <div className="text-center text-gray-400 text-sm italic">
                    N/A
                  </div>
                )}
              </div>

              {/* Column 6: Button */}
              <div className="col-span-1 flex justify-center">
                <button className="bg-black hover:bg-gray-800 text-white px-6 py-3 rounded-lg font-bold shadow-md transition-all active:scale-95 w-full md:w-auto uppercase tracking-wide text-sm">
                  Save Changes
                </button>
              </div>
            </form>
          ))}

          {(!users || users.length === 0) && (
            <div className="p-16 text-center bg-gray-50">
              <ShieldAlert className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-2xl font-bold text-gray-400">
                No users found.
              </p>
              <p className="text-gray-400 mt-2">
                Create your first user above.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
