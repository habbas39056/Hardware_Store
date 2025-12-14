import { createClient } from "@/lib/supabase/server";
import { updateUserStore } from "@/app/actions/user-actions";
import { Users } from "lucide-react";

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
    <div className="max-w-6xl mx-auto p-8">
      <h1 className="text-3xl font-bold mb-8 flex items-center gap-2">
        <Users className="w-8 h-8" /> User Management
      </h1>

      <div className="bg-white shadow rounded-lg overflow-hidden border border-gray-200">
        {/* --- TABLE HEADER (Using Grid instead of <thead>) --- */}
        <div className="grid grid-cols-1 md:grid-cols-4 bg-gray-100 p-4 font-semibold text-gray-600 uppercase text-sm border-b">
          <div>Email / User</div>
          <div>Role</div>
          <div>Assigned Store</div>
          <div>Action</div>
        </div>

        {/* --- TABLE BODY (Using Forms instead of <tr>) --- */}
        <div className="divide-y divide-gray-200">
          {users?.map((user) => (
            <form
              key={user.id}
              action={updateUserStore}
              className="grid grid-cols-1 md:grid-cols-4 p-4 items-center hover:bg-gray-50 gap-4"
            >
              <input type="hidden" name="userId" value={user.id} />

              {/* Column 1: Email */}
              <div className="overflow-hidden">
                <div className="font-medium text-gray-900 truncate">
                  {user.email || "No Email"}
                </div>
                <div className="text-xs text-gray-500 font-mono">
                  {user.id.slice(0, 8)}...
                </div>
              </div>

              {/* Column 2: Role */}
              <div>
                <select
                  name="role"
                  defaultValue={user.role || "store_user"}
                  className="border rounded p-2 bg-white w-full md:w-32"
                >
                  <option value="store_user">Store User</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              {/* Column 3: Store */}
              <div>
                <select
                  name="storeId"
                  defaultValue={user.store_id || "null"}
                  className="border rounded p-2 bg-white w-full md:w-48"
                >
                  <option value="null">-- No Store --</option>
                  {stores?.map((store) => (
                    <option key={store.id} value={store.id}>
                      {store.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Column 4: Button */}
              <div>
                <button className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded text-sm font-medium transition w-full md:w-auto">
                  Save
                </button>
              </div>
            </form>
          ))}

          {(!users || users.length === 0) && (
            <div className="p-8 text-center text-gray-500">No users found.</div>
          )}
        </div>
      </div>
    </div>
  );
}
