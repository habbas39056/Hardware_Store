import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export default async function RootPage() {
  const supabase = await createClient();

  // 1. Get the authenticated user
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  // 2. Fetch Profile Safely
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  // 3. Handle Database Errors
  if (error) {
    console.error("Database Error:", error);
    return (
      <div className="p-10 text-red-600">
        <h1 className="text-2xl font-bold">Database Error</h1>
        <p>{error.message}</p>
        <p className="mt-4 text-sm bg-gray-100 p-2 rounded border">
          Hint: Ensure your RLS policies are set up in the SQL Editor.
        </p>
      </div>
    );
  }

  // 4. Handle "Profile Missing" (The likely cause of your previous error)
  if (!profile) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-gray-50 p-6 text-center">
        <div className="bg-white p-8 rounded-xl shadow-lg max-w-lg border border-orange-200">
          <div className="w-16 h-16 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">
            ⚠️
          </div>
          <h1 className="text-2xl font-bold text-gray-800 mb-2">
            Setup Required
          </h1>
          <p className="text-gray-600 mb-6">
            You are logged in, but your user account is not linked to a{" "}
            <strong>Profile</strong>.
          </p>

          <div className="bg-gray-900 text-gray-200 text-left p-4 rounded-lg text-sm font-mono overflow-x-auto mb-6">
            <p className="text-gray-500 mb-1">// Copy this User ID:</p>
            {user.id}
          </div>

          <div className="text-left text-sm text-gray-700 space-y-3">
            <p>
              <strong>Step 1:</strong> Go to Supabase Dashboard &rarr; Table
              Editor &rarr; <code>profiles</code>.
            </p>
            <p>
              <strong>Step 2:</strong> Click "Insert New Row".
            </p>
            <p>
              <strong>Step 3:</strong> Paste the ID above into the{" "}
              <code>id</code> column.
            </p>
            <p>
              <strong>Step 4:</strong> Set <code>role</code> to{" "}
              <code>admin</code>.
            </p>
          </div>

          {/* ✅ FIXED: Changed button to a simple link to avoid Client Component error */}
          <a
            href="/"
            className="block text-center mt-8 px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 font-medium w-full"
          >
            I have done this, Refresh Page
          </a>
        </div>
      </div>
    );
  }

  // 5. Success! Redirect
  if (profile.role === "admin") redirect("/admin-dashboard");
  if (profile.role === "store_user") redirect("/store-dashboard");
  if (profile.role === "cashier") redirect("/cashier-dashboard");
  if (profile.role === "warehouse") redirect("/warehouse-dashboard");

  return <div className="p-10">Unknown Role: {profile.role}</div>;
}
