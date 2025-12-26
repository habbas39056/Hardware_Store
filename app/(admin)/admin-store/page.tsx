"use client";

import { useState, useEffect } from "react";
import { createAdminStore } from "@/app/actions/store-actions";
import { useRouter } from "next/navigation";
import { Store, User, ShieldCheck, Settings, ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function AdminStorePage() {
  const [isPending, setIsPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageType, setMessageType] = useState<"success" | "error" | "info">("info");
  const [hasStore, setHasStore] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const checkStoreStatus = async () => {
      setLoading(true);
      try {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
          setMessage("User not authenticated");
          setMessageType("error");
          setLoading(false);
          return;
        }

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("store_id")
          .eq("id", user.id)
          .single();

        if (profileError) {
          setMessage("Error fetching profile: " + profileError.message);
          setMessageType("error");
        } else if (profile?.store_id) {
          setHasStore(true);
          setMessage("You already have a store assigned. Redirecting to your store...");
          setMessageType("success");
          // Redirect after a short delay to show the message
          setTimeout(() => {
            router.push("/store-sales");
          }, 2000);
        } else {
          setHasStore(false);
          setMessage("You don't have a dedicated store yet. Create one below.");
          setMessageType("info");
        }
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "An error occurred");
        setMessageType("error");
      } finally {
        setLoading(false);
      }
    };

    checkStoreStatus();
  }, [router]);

  const handleCreateAdminStore = () => {
    setIsPending(true);
    setMessage(null);

    createAdminStore()
      .then((result) => {
        if (result.success) {
          setMessage(result.message);
          setMessageType("success");
          // Redirect to the store sales page after a short delay
          setTimeout(() => {
            router.push("/store-sales");
          }, 1500);
        }
      })
      .catch((error) => {
        setMessage(error instanceof Error ? error.message : "An error occurred");
        setMessageType("error");
      })
      .finally(() => {
        setIsPending(false);
      });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 p-8 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-black font-bold">Checking store status...</p>
        </div>
      </div>
    );
  }

  if (hasStore) {
    return (
      <div className="min-h-screen bg-gray-50 p-8">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-2">
              <ShieldCheck className="text-black" size={36} strokeWidth={3} />
              <h1 className="text-4xl font-black text-slate-900 uppercase tracking-tight leading-none">
                Admin Store
              </h1>
            </div>
            <p className="text-black font-bold ml-12">
              Access your dedicated admin store
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200">
            <div className="flex items-center gap-4 mb-6">
              <div className="bg-green-100 p-3 rounded-xl">
                <Store className="text-green-600" size={24} />
              </div>
              <div>
                <h3 className="font-black text-black uppercase text-xl">Store Already Assigned</h3>
                <p className="text-gray-700 mt-2">
                  You already have a dedicated admin store. You can access it now.
                </p>
              </div>
            </div>

            {message && (
              <div className={`mb-6 p-4 rounded-xl ${
                messageType === "success"
                  ? "bg-green-100 text-green-800"
                  : messageType === "error"
                    ? "bg-red-100 text-red-800"
                    : "bg-blue-100 text-blue-800"
              }`}>
                {message}
              </div>
            )}

            <div className="flex gap-4">
              <button
                onClick={() => router.push("/store-sales")}
                className="bg-green-600 hover:bg-green-700 text-white font-black py-4 px-8 rounded-xl uppercase tracking-wider transition-colors flex items-center gap-2"
              >
                <Store size={20} />
                Go to My Store
              </button>

              <button
                onClick={() => router.push("/admin-dashboard")}
                className="bg-gray-200 hover:bg-gray-300 text-black font-black py-4 px-8 rounded-xl uppercase tracking-wider transition-colors flex items-center gap-2"
              >
                <ArrowLeft size={20} />
                Back to Admin Dashboard
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <ShieldCheck className="text-black" size={36} strokeWidth={3} />
            <h1 className="text-4xl font-black text-slate-900 uppercase tracking-tight leading-none">
              Admin Store Setup
            </h1>
          </div>
          <p className="text-black font-bold ml-12">
            Create your dedicated admin store for independent operations
          </p>
        </div>

        {/* Info Card */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200 mb-8">
          <div className="flex items-start gap-4">
            <div className="bg-blue-100 p-3 rounded-xl">
              <Settings className="text-blue-600" size={24} />
            </div>
            <div>
              <h3 className="font-black text-black uppercase text-lg mb-2">Admin Store Functionality</h3>
              <p className="text-gray-700 mb-4">
                As an admin, you can create your own dedicated store for independent operations.
                This allows you to manage your own inventory and sales separately from other stores.
              </p>
              <ul className="list-disc list-inside text-gray-700 space-y-1">
                <li>Create and manage your own inventory</li>
                <li>Process sales independently</li>
                <li>Track your own sales performance</li>
                <li>Maintain separation from other store operations</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Action Card */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200">
          <h3 className="font-black text-black uppercase text-xl mb-6">Setup Your Admin Store</h3>

          {message && (
            <div className={`mb-6 p-4 rounded-xl ${
              messageType === "success"
                ? "bg-green-100 text-green-800"
                : messageType === "error"
                  ? "bg-red-100 text-red-800"
                  : "bg-blue-100 text-blue-800"
            }`}>
              {message}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1 bg-gray-50 p-4 rounded-xl border-2 border-gray-200">
              <div className="flex items-center gap-3 mb-2">
                <Store className="text-black" size={20} />
                <h4 className="font-black text-black uppercase">Your Admin Store</h4>
              </div>
              <p className="text-gray-600 text-sm">
                A dedicated store will be created for your administrative operations with a unique name.
              </p>
            </div>

            <div className="flex-1 bg-gray-50 p-4 rounded-xl border-2 border-gray-200">
              <div className="flex items-center gap-3 mb-2">
                <User className="text-black" size={20} />
                <h4 className="font-black text-black uppercase">Profile Assignment</h4>
              </div>
              <p className="text-gray-600 text-sm">
                Your admin profile will be assigned to this store, allowing independent operations.
              </p>
            </div>
          </div>

          <div className="mt-8 flex justify-between">
            <button
              onClick={() => router.push("/admin-dashboard")}
              className="bg-gray-200 hover:bg-gray-300 text-black font-black py-4 px-8 rounded-xl uppercase tracking-wider transition-colors flex items-center gap-2"
            >
              <ArrowLeft size={20} />
              Back to Admin Dashboard
            </button>

            <button
              onClick={handleCreateAdminStore}
              disabled={isPending}
              className="bg-blue-600 hover:bg-blue-700 text-white font-black py-4 px-8 rounded-xl uppercase tracking-wider transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              {isPending ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  Setting up...
                </>
              ) : (
                <>
                  <Store size={20} />
                  Create Admin Store
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}