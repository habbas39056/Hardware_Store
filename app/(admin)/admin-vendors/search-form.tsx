"use client";

import { Search } from "lucide-react";
import { useState, useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export function SearchVendors({ query }: { query: string }) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { replace } = useRouter();
  const [searchQuery, setSearchQuery] = useState(query || "");

  useEffect(() => {
    setSearchQuery(query || "");
  }, [query]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();

    const params = new URLSearchParams(searchParams);
    if (searchQuery) {
      params.set('query', searchQuery);
    } else {
      params.delete('query');
    }
    replace(`${pathname}?${params.toString()}`);
  };

  return (
    <form onSubmit={handleSearch} className="relative mb-4 md:mb-6">
      <label htmlFor="search" className="sr-only">
        Search
      </label>
      <input
        id="search"
        name="query"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        placeholder="SEARCH VENDORS..."
        className="w-full rounded-xl border-2 border-slate-100 bg-white py-3 md:py-4 pl-12 md:pl-14 pr-4 text-sm md:text-base font-black uppercase tracking-wide focus:border-black outline-none transition-all placeholder:text-slate-400"
      />
      <Search className="absolute left-4 md:left-5 top-1/2 md:size-6 size-5 -translate-y-1/2 text-slate-400" strokeWidth={3} />
    </form>
  );
}