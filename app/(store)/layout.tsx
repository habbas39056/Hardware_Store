import Link from "next/link";
import {
  LayoutDashboard,
  ShoppingCart,
  Archive,
  FilePlus,
  LogOut,
} from "lucide-react";
import { signOut } from "@/app/actions/auth-actions";

export default function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="w-64 bg-blue-900 text-white p-6 flex flex-col justify-between">
        <div>
          <h2 className="text-xl font-bold mb-8">Store Portal</h2>
          <nav className="space-y-4">
            <Link
              href="/store-dashboard"
              className="flex items-center gap-2 hover:text-blue-300"
            >
              <LayoutDashboard size={20} /> Overview
            </Link>
            <Link
              href="/store-inventory"
              className="flex items-center gap-2 hover:text-blue-300"
            >
              <Archive size={20} /> My Stock
            </Link>
            <Link
              href="/store-sales"
              className="flex items-center gap-2 hover:text-blue-300"
            >
              <ShoppingCart size={20} /> New Sale
            </Link>
            <Link
              href="/pos/create"
              className="flex items-center gap-2 hover:text-blue-300"
            >
              <FilePlus size={20} /> Request Stock (PO)
            </Link>
          </nav>
        </div>

        {/* Logout Section */}
        <form action={signOut}>
          <button className="flex items-center gap-2 text-blue-200 hover:text-white w-full text-left transition hover:bg-blue-800 p-2 rounded">
            <LogOut size={20} /> Sign Out
          </button>
        </form>
      </aside>

      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  );
}
