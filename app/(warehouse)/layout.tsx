"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  PackageCheck,
  Users,
  UserCog,
  LogOut,
  Warehouse, // Warehouse Icon
} from "lucide-react";
import { signOut } from "@/app/actions/auth-actions";
import NotificationIndicator from "@/components/NotificationIndicator";
import HighlightedNavLink from "@/components/HighlightedNavLink";
import MobileFriendlySidebar from "@/components/MobileFriendlySidebar";

export default function WarehouseLayout({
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
              <div className="flex items-center gap-3 text-orange-500">
                <Warehouse size={32} strokeWidth={2.5} />
              </div>
              <div className="flex items-center">
                <NotificationIndicator />
              </div>
            </div>
            <h2 className="text-3xl font-black uppercase tracking-tighter leading-none">
              Warehouse
              <br />
              Portal
            </h2>
            <p className="text-xs font-bold text-slate-900 uppercase tracking-widest mt-2">
              Inventory Control
            </p>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 px-4 space-y-2 overflow-y-auto mt-6 custom-scrollbar">
            <SidebarLink
              href="/warehouse-dashboard"
              icon={LayoutDashboard}
              label="Dashboard"
              isActive={pathname === "/warehouse-dashboard"}
            />

            <SidebarLink
              href="/warehouse-inventory"
              icon={Package}
              label="Inventory"
              isActive={pathname === "/warehouse-inventory"}
            />

            <HighlightedNavLink
              href="/warehouse-sales"
              icon={PackageCheck}
              label="Sales Records"
              isActive={pathname === "/warehouse-sales"}
              notificationType="pending_approval"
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
        ${
          isActive
            ? "bg-orange-600 text-white shadow-lg shadow-orange-900/50" // Active Style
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