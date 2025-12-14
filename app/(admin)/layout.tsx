import Link from "next/link";
import {
  LayoutDashboard,
  Box,
  FileText,
  Users,
  UserCog,
  LogOut,
} from "lucide-react";
import { signOut } from "@/app/actions/auth-actions";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-white p-6 flex flex-col justify-between">
        <div>
          <h2 className="text-xl font-bold mb-8">Admin Portal</h2>
          <nav className="space-y-4">
            <Link
              href="/admin-dashboard"
              className="flex items-center gap-2 hover:text-blue-400"
            >
              <LayoutDashboard size={20} /> Dashboard
            </Link>

            <Link
              href="/admin-inventory"
              className="flex items-center gap-2 hover:text-blue-400"
            >
              <Box size={20} /> Master Stock
            </Link>

            <Link
              href="/admin-pos"
              className="flex items-center gap-2 hover:text-blue-400"
            >
              <FileText size={20} /> Review POs
            </Link>

            <Link
              href="/admin-stores"
              className="flex items-center gap-2 hover:text-blue-400"
            >
              <Users size={20} /> Stores
            </Link>

            {/* ✅ FIXED: Styled the Users link to match the others */}
            <Link
              href="/admin-users"
              className="flex items-center gap-2 hover:text-blue-400"
            >
              <UserCog size={20} /> User Management
            </Link>
          </nav>
        </div>

        {/* Logout Section */}
        <form action={signOut}>
          <button className="flex items-center gap-2 text-slate-400 hover:text-white w-full text-left transition hover:bg-slate-800 p-2 rounded">
            <LogOut size={20} /> Sign Out
          </button>
        </form>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  );
}
