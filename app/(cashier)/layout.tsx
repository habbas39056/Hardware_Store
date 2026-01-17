"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  DollarSign,
  Users,
  UserCog,
  LogOut,
  CreditCard, // Cashier Icon
} from "lucide-react";
import { signOut } from "@/app/actions/auth-actions";
import NotificationIndicator from "@/components/NotificationIndicator";
import HighlightedNavLink from "@/components/HighlightedNavLink";

export default function CashierLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="flex h-screen bg-gray-100 overflow-hidden font-sans">
      {/* --- SIDEBAR --- */}
      <aside className="w-72 bg-slate-900 text-white flex flex-col border-r border-slate-800 shadow-2xl relative z-20 shrink-0">
        {/* Logo / Header Area */}
        <div className="p-8 pb-10 bg-slate-950">
          <div className="flex items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-3 text-green-500">
              <CreditCard size={32} strokeWidth={2.5} />
            </div>
            <div className="flex items-center">
              <NotificationIndicator />
            </div>
          </div>
          <h2 className="text-3xl font-black uppercase tracking-tighter leading-none">
            Cashier
            <br />
            Portal
          </h2>
          <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mt-2">
            Payment Processing
          </p>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-4 space-y-2 overflow-y-auto mt-6 custom-scrollbar">
          <SidebarLink
            href="/cashier-dashboard"
            icon={LayoutDashboard}
            label="Dashboard"
            isActive={pathname === "/cashier-dashboard"}
          />

          <HighlightedNavLink
            href="/cashier-sales"
            icon={FileText}
            label="Sales Records"
            isActive={pathname === "/cashier-sales"}
            notificationType="pending_payment"
          />

          <SidebarLink
            href="/cashier-payments"
            icon={DollarSign}
            label="Payment Records"
            isActive={pathname === "/cashier-payments"}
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
            ? "bg-green-600 text-white shadow-lg shadow-green-900/50" // Active Style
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