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
  ChevronDown,
  Wallet,
  RotateCcw,
} from "lucide-react";
import { signOut } from "@/app/actions/auth-actions";
import { createClient } from "@/lib/supabase/client";
import NotificationIndicator from "@/components/NotificationIndicator";
import HighlightedNavLink from "@/components/HighlightedNavLink";
import MobileFriendlySidebar from "@/components/MobileFriendlySidebar";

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
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;

        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .single();

        if (profile?.role === "admin") setIsAdmin(true);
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
    <MobileFriendlySidebar
      sidebarContent={
        <>
          {/* Logo Area */}
          <div className="p-8 pb-10 bg-slate-950">
            <div className="flex items-center justify-between gap-3 mb-2">
              <div className="flex items-center gap-3 text-blue-400">
                <Store size={32} strokeWidth={2.5} />
              </div>
              <NotificationIndicator />
            </div>
            <h2 className="text-3xl font-black uppercase tracking-tighter leading-none text-white">
              Store
              <br />
              Portal
            </h2>
          </div>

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

            {/* --- PAYMENTS DROPDOWN --- */}
            <NavGroup
              label="Payments"
              icon={Wallet}
              activePaths={[
                "/store-sales",
                "/payment-in",
                "/sales-return",
                "/sales",
                "/customers",
                "/vendors",
                "/store-advance-sales",
              ]}
            >
              <SidebarLink
                href="/store-sales"
                icon={ShoppingCart}
                label="New Sale"
                isActive={pathname === "/store-sales"}
              />
              {/* MOVED ADVANCE SALES HERE */}
              <HighlightedNavLink
                href="/store-advance-sales"
                icon={ClipboardList}
                label="Advance Sales"
                isActive={
                  pathname === "/store-advance-sales" ||
                  pathname.startsWith("/store-advance-sales")
                }
                notificationType="advance_sale"
              />
              <SidebarLink
                href="/payment-in"
                icon={FilePlus}
                label="Payment In"
                isActive={pathname === "/payment-in"}
              />
              <SidebarLink
                href="/sales-return"
                icon={ClipboardList}
                label="Sales Return"
                isActive={pathname === "/sales-return"}
              />
              <SidebarLink
                href="/sales"
                icon={ShoppingCart}
                label="Sale History"
                isActive={pathname === "/sales"}
              />
              <SidebarLink
                href="/customers"
                icon={ShoppingCart}
                label="Customers"
                isActive={pathname === "/customers"}
              />
            </NavGroup>

            {/* --- RETURNS/EXPENSES DROPDOWN --- */}
            <NavGroup
              label="Returns"
              icon={RotateCcw}
              activePaths={[
                "/payment-out",
                "/expense-cashbook",
                // "/purchase-return",
                "/pos",
                "/store-receive-purchase",
                "/store/end-day-sales",
                "/store/received-sales",
              ]}
            >
              {/* MOVED MY ORDERS HERE */}
              <HighlightedNavLink
                href="/pos"
                icon={ClipboardList}
                label="Create PO"
                isActive={pathname === "/pos" || pathname.startsWith("/pos/")}
                notificationType={["new_po", "po_approved"]}
              />
              {/* MOVED RECEIVE PURCHASE HERE */}
              <HighlightedNavLink
                href="/store-receive-purchase"
                icon={ClipboardList}
                label="Create GRN"
                isActive={pathname === "/store-receive-purchase"}
                notificationType="new_grn"
              />
              <SidebarLink
                href="/payment-out"
                icon={FilePlus}
                label="Payment Out"
                isActive={pathname === "/payment-out"}
              />
              <SidebarLink
                href="/expense-cashbook"
                icon={FilePlus}
                label="Expense Cashbook"
                isActive={pathname === "/expense-cashbook"}
              />
              <SidebarLink
                href="/grn-return"
                icon={ClipboardList}
                label="GRN Return"
                isActive={pathname === "/grn-return"}
              />
              <SidebarLink
                href="/store/end-day-sales"
                icon={FilePlus}
                label="End Day Sales"
                isActive={pathname === "/store/end-day-sales"}
              />
              <SidebarLink
                href="/store/received-sales"
                icon={Archive}
                label="Received Sales"
                isActive={pathname === "/store/received-sales"}
              />
            </NavGroup>
          </nav>

          {/* Admin Back & Logout */}
          {isAdmin && (
            <div className="p-4 border-t border-slate-800">
              <Link
                href="/admin-dashboard"
                className="flex items-center gap-4 px-5 py-4 rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white transition-all"
              >
                <ArrowLeft size={22} strokeWidth={2.5} />
                <span className="font-bold uppercase text-sm">
                  Back to Admin
                </span>
              </Link>
            </div>
          )}

          <div className="p-4 mt-auto bg-slate-950 border-t border-slate-800">
            <form action={signOut}>
              <button className="flex items-center gap-3 text-red-400 hover:bg-red-600 hover:text-white w-full transition-all p-4 rounded-xl font-bold uppercase tracking-wide group">
                <LogOut size={20} strokeWidth={3} />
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

// --- DROPDOWN GROUP COMPONENT ---
function NavGroup({
  label,
  icon: Icon,
  children,
  activePaths,
}: {
  label: string;
  icon: any;
  children: React.ReactNode;
  activePaths: string[];
}) {
  const pathname = usePathname();
  // Check if current path starts with any of the activePaths to keep dropdown open
  const isCurrentlyActive = activePaths.some((path) =>
    pathname.startsWith(path),
  );
  const [isOpen, setIsOpen] = useState(isCurrentlyActive);

  // Sync open state if navigation happens externally
  useEffect(() => {
    if (isCurrentlyActive) setIsOpen(true);
  }, [isCurrentlyActive]);

  return (
    <div className="space-y-1">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center justify-between w-full px-5 py-4 rounded-xl transition-all duration-200 group
          ${isCurrentlyActive ? "text-white" : "text-slate-400 hover:bg-slate-800 hover:text-white"}`}
      >
        <div className="flex items-center gap-4">
          <Icon
            size={22}
            strokeWidth={2.5}
            className={isCurrentlyActive ? "text-blue-400" : "text-slate-500"}
          />
          <span className="font-bold uppercase tracking-wide text-sm">
            {label}
          </span>
        </div>
        <ChevronDown
          size={18}
          className={`transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
      {isOpen && (
        <div className="pl-6 space-y-1 mt-1 border-l-2 border-slate-800 ml-6">
          {children}
        </div>
      )}
    </div>
  );
}

// --- SidebarLink ---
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
      className={`flex items-center gap-4 px-5 py-3 rounded-xl transition-all duration-200 group active:scale-[0.98]
        ${isActive ? "bg-blue-600 text-white shadow-lg shadow-blue-900/50" : "text-slate-400 hover:bg-slate-800 hover:text-white"}
      `}
    >
      <Icon
        size={20}
        strokeWidth={2.5}
        className={
          isActive ? "text-white" : "text-slate-500 group-hover:text-white"
        }
      />
      <span className="font-bold uppercase tracking-wide text-[13px]">
        {label}
      </span>
    </Link>
  );
}
