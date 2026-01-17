'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertTriangle, PackageCheck, ArrowLeft } from 'lucide-react';
import { Profile } from '@/types/supabase';

export default function WarehouseInventory() {
  const [userProfile, setUserProfile] = useState<Profile | null>(null);
  const router = useRouter();

  useEffect(() => {
    // In a real implementation, you would fetch the profile from Supabase
    // For now, we'll simulate the check
    const checkAuth = () => {
      // This page is intentionally kept simple as per requirements
      // Warehouse users should focus on sales approval, not inventory
    };

    checkAuth();
  }, []);

  return (
    <div className="p-8 max-w-4xl mx-auto min-h-screen bg-gray-50">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
        <div className="mx-auto w-16 h-16 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center mb-6">
          <PackageCheck size={32} />
        </div>

        <h1 className="text-3xl font-black text-slate-900 uppercase mb-4">
          Sales Approval
        </h1>

        <p className="text-slate-600 text-lg mb-8">
          Warehouse inventory management is not required. Please use the Sales section to approve items for sales.
        </p>

        <div className="bg-blue-50 border border-blue-200 rounded-xl p-6 mb-8">
          <h2 className="font-bold text-blue-800 text-lg mb-2">Note</h2>
          <p className="text-blue-700">
            As a warehouse user, your primary responsibility is to approve sales items based on availability.
            You can view and approve sales from the "Sales Records" section.
          </p>
        </div>

        <Link
          href="/warehouse-sales"
          className="inline-flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-bold transition-colors"
        >
          <ArrowLeft size={18} />
          Go to Sales Approval
        </Link>
      </div>
    </div>
  );
}