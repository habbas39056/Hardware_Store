"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface MobileFriendlySidebarProps {
  sidebarContent: React.ReactNode;
  children: React.ReactNode;
}

export default function MobileFriendlySidebar({
  sidebarContent,
  children
}: MobileFriendlySidebarProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();

  // Close sidebar on route change
  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  return (
    <div className="flex flex-col md:flex-row h-screen bg-gray-100 overflow-hidden font-sans">
      {/* Mobile menu button */}
      <div className="md:hidden p-4 bg-slate-900 text-white flex items-center justify-between z-30">
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-2 rounded-lg hover:bg-slate-800 transition-colors"
        >
          {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
        <div className="font-black text-lg uppercase tracking-tight">Menu</div>
      </div>

      {/* Sidebar - Hidden on mobile when closed, overlay when open */}
      <aside
        className={`fixed md:relative z-20 inset-y-0 transform transition-transform duration-300 ease-in-out bg-slate-900 text-white w-72 h-screen md:h-auto
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
          md:translate-x-0 md:w-72 flex flex-col border-r border-slate-800 shadow-2xl`}
      >
        <div className="p-4 md:hidden flex justify-end">
          <button
            onClick={() => setSidebarOpen(false)}
            className="p-2 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        {sidebarContent}
      </aside>

      {/* Overlay for mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-10 md:hidden"
          onClick={() => setSidebarOpen(false)}
        ></div>
      )}

      {/* Main content */}
      <main className="flex-1 overflow-auto bg-gray-50 relative w-full h-auto md:h-full">
        {children}
      </main>
    </div>
  );
}