"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  ShoppingCart,
  Archive,
  FilePlus,
  LogOut,
  ClipboardList,
  Store,
  ArrowLeft,
} from "lucide-react";
import { signOut } from "@/app/actions/auth-actions";
import { createClient } from "@/lib/supabase/client";
import NotificationIndicator from "@/components/NotificationIndicator";
import HighlightedNavLink from "@/components/HighlightedNavLink";

export default function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkUserRole = async () => {
      setLoading(true);
      try {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) return;

        const { data: profile, error } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .single();

        if (error) {
          console.error("Error fetching profile:", error);
        } else if (profile?.role === 'admin') {
          setIsAdmin(true);
        }
      } catch (error) {
        console.error("Error checking user role:", error);
      } finally {
        setLoading(false);
      }
    };

    checkUserRole();
  }, []);

  if (loading) {
    return (
      <div className="flex h-screen bg-gray-50 overflow-hidden font-sans">
        <div className="flex-1 flex items-center justify-center">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden font-sans">
      {/* --- SIDEBAR --- */}
      <aside className="w-72 bg-slate-900 text-white flex flex-col border-r border-slate-800 shadow-2xl relative z-20 shrink-0">
        {/* Logo / Header Area */}
        <div className="p-8 pb-10 bg-slate-950">
          <div className="flex items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-3 text-blue-400">
              <Store size={32} strokeWidth={2.5} />
            </div>
            <div className="flex items-center">
              <NotificationIndicator />
            </div>
          </div>
          <h2 className="text-3xl font-black uppercase tracking-tighter leading-none">
            Store
            <br />
            Portal
          </h2>
          <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mt-2">
            Management System
          </p>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-4 space-y-2 overflow-y-auto mt-6 custom-scrollbar">
          <SidebarLink
            href="/store-dashboard"
            icon={LayoutDashboard}
            label="Overview"
            isActive={pathname === "/store-dashboard"}
          />
          <SidebarLink
            href="/store-inventory"
            icon={Archive}
            label="My Stock"
            isActive={pathname === "/store-inventory"}
          />
          <SidebarLink
            href="/store-sales"
            icon={ShoppingCart}
            label="New Sale"
            isActive={pathname === "/store-sales"}
          />

          {/* Section Divider */}
          <div className="pt-6 pb-2">
            <div className="border-t border-slate-800 mb-4 mx-2"></div>
            <p className="px-4 text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">
              Orders
            </p>
          </div>

          <HighlightedNavLink
            href="/pos"
            icon={ClipboardList}
            label="My Orders"
            isActive={pathname === "/pos" || pathname.startsWith("/pos/")}
            notificationType={["new_po", "po_approved"]}
          />
          <HighlightedNavLink
            href="/pos/create"
            icon={FilePlus}
            label="Request Stock"
            isActive={pathname === "/pos/create"}
          />
          <HighlightedNavLink
            href="/store-receive-purchase"
            icon={ClipboardList}
            label="Receive Purchase"
            isActive={pathname === "/store-receive-purchase" || pathname.startsWith("/store-receive-purchase/")}
            notificationType="new_grn"
          />
          <SidebarLink
            href="/sales"
            icon={ShoppingCart}
            label="Sale History"
            isActive={pathname === "/sales"}
          />
        </nav>

        {/* Admin Back Button - Only show if user is admin */}
        {isAdmin && (
          <div className="p-4 border-t border-slate-800">
            <Link
              href="/admin-dashboard"
              className="flex items-center gap-4 px-5 py-4 rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white transition-all duration-200 group"
            >
              <ArrowLeft size={22} strokeWidth={2.5} className="transition-colors text-slate-500 group-hover:text-white" />
              <span className="font-bold uppercase tracking-wide text-sm">Back to Admin</span>
            </Link>
          </div>
        )}

        {/* Logout Section */}
        <div className="p-4 mt-auto bg-slate-950 border-t border-slate-800">
          <form action={signOut}>
            <button className="flex items-center gap-3 text-red-400 hover:bg-red-600 hover:text-white w-full text-left transition-all duration-200 p-4 rounded-xl font-bold uppercase tracking-wide group">
              <LogOut
                size={20}
                strokeWidth={3}
                className="group-hover:stroke-white"
              />
              Sign Out
            </button>
          </form>
        </div>
      </aside>

      {/* --- MAIN CONTENT AREA --- */}
      <main className="flex-1 overflow-auto bg-gray-50 relative w-full">
        {children}
      </main>
    </div>
  );
}

// --- Helper Component for Links ---
function SidebarLink({
  href,
  icon: Icon,
  label,
  isActive,
}: {
  href: string;
  icon: any;
  label: string;
  isActive: boolean;
}) {
  return (
    <Link
      href={href}
      className={`flex items-center gap-4 px-5 py-4 rounded-xl transition-all duration-200 group active:scale-[0.98]
        ${
          isActive
            ? "bg-blue-600 text-white shadow-lg shadow-blue-900/50" // Active Style
            : "text-slate-400 hover:bg-slate-800 hover:text-white" // Inactive Style
        }
      `}
    >
      <Icon
        size={22}
        strokeWidth={2.5}
        className={`transition-colors ${
          isActive ? "text-white" : "text-slate-500 group-hover:text-white"
        }`}
      />
      <span className="font-bold uppercase tracking-wide text-sm">{label}</span>
    </Link>
  );
}