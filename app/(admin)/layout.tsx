"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Box,
  FileText,
  Users,
  UserCog,
  LogOut,
  ShieldCheck, // Admin Logo Icon
  Store,
  Plus,
} from "lucide-react";
import { signOut } from "@/app/actions/auth-actions";
import NotificationIndicator from "@/components/NotificationIndicator";
import HighlightedNavLink from "@/components/HighlightedNavLink";
import MobileFriendlySidebar from "@/components/MobileFriendlySidebar";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <MobileFriendlySidebar
      sidebarContent={
        <>
          {/* Logo / Header Area */}
          <div className="p-8 pb-10 bg-slate-950">
            <div className="flex items-center justify-between gap-3 mb-2">
              <div className="flex items-center gap-3 text-blue-500">
                <ShieldCheck size={32} strokeWidth={2.5} />
              </div>
              <div className="flex items-center">
                <NotificationIndicator />
              </div>
            </div>
            <h2 className="text-3xl font-black uppercase tracking-tighter leading-none">
              Admin
              <br />
              Portal
            </h2>
            <p className="text-xs font-bold text-slate-900 uppercase tracking-widest mt-2">
              System Control
            </p>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 px-4 space-y-2 overflow-y-auto mt-6 custom-scrollbar">
            <SidebarLink
              href="/admin-dashboard"
              icon={LayoutDashboard}
              label="Dashboard"
              isActive={pathname === "/admin-dashboard"}
            />

            {/* <SidebarLink
              href="/store-sales"
              icon={FileText}
              label="POS Terminal"
              isActive={pathname === "/store-sales"}
            /> */}

            {/* <SidebarLink
              href="/admin-products"
              icon={Box}
              label="Master Stock"
              isActive={pathname === "/admin-products"}
            /> */}

            <HighlightedNavLink
              href="/admin-pos"
              icon={FileText}
              label="Review POs"
              isActive={pathname === "/admin-pos"}
              notificationType="new_po"
            />

            <HighlightedNavLink
              href="/admin-grn"
              icon={FileText}
              label="View GRNs"
              isActive={pathname === "/admin-grn"}
              notificationType="new_grn"
            />

            <SidebarLink
              href="/admin-grn/create"
              icon={Plus}
              label="Receive Purchase"
              isActive={pathname === "/admin-grn/create"}
            />

            <SidebarLink
              href="/admin-sales"
              icon={FileText}
              label="Sales"
              isActive={pathname === "/admin-sales"}
            />
            <SidebarLink
              href="/admin/forwarding-rules"
              icon={FileText}
              label="Forwarding Rules"
              isActive={pathname === "/admin/forwarding-rules"}
            />
            <SidebarLink
              href="/admin/review-sales"
              icon={FileText}
              label="Review Sales"
              isActive={pathname === "/admin/review-sales"}
            />

            <div className="pt-6 pb-2">
              <div className="border-t border-slate-800 mb-4 mx-2"></div>
              <p className="px-4 text-xs font-black text-slate-900 uppercase tracking-widest mb-2">
                Management
              </p>
            </div>

            <SidebarLink
              href="/admin-inventory"
              icon={Box}
              label="Store Inventory"
              isActive={pathname === "/admin-inventory"}
            />
            <SidebarLink
              href="/admin-warehouse-inventory"
              icon={Box}
              label="Warehouse Inventory"
              isActive={pathname === "/admin-warehouse-inventory"}
            />

            <SidebarLink
              href="/admin-store"
              icon={Store}
              label="My Store"
              isActive={pathname === "/admin-store"}
            />

            <SidebarLink
              href="/admin-stores"
              icon={Users}
              label="All Stores"
              isActive={pathname === "/admin-stores"}
            />

            <SidebarLink
              href="/admin-vendors"
              icon={Users}
              label="Vendors"
              isActive={pathname === "/admin-vendors"}
            />

            <SidebarLink
              href="/admin-users"
              icon={UserCog}
              label="Users"
              isActive={pathname === "/admin-users"}
            />
          </nav>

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
        </>
      }
      children={children}
    />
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
        ${isActive
          ? "bg-blue-600 text-white shadow-lg shadow-blue-900/50" // Active Style
          : "text-slate-400 hover:bg-slate-800 hover:text-white" // Inactive Style
        }
      `}
    >
      <Icon
        size={22}
        strokeWidth={2.5}
        className={`transition-colors ${isActive ? "text-white" : "text-slate-500 group-hover:text-white"
          }`}
      />
      <span className="font-bold uppercase tracking-wide text-sm">{label}</span>
    </Link>
  );
}
