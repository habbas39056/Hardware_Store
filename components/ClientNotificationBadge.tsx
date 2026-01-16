"use client";

import { useState, useEffect } from "react";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface ClientNotificationBadgeProps {
  initialCount: number;
  onRefresh?: () => void; // Callback to refresh the count when needed
}

export default function ClientNotificationBadge({ initialCount, onRefresh }: ClientNotificationBadgeProps) {
  const [count, setCount] = useState(initialCount);

  // Refresh the count when onRefresh is called from parent
  useEffect(() => {
    setCount(initialCount);
  }, [initialCount]);

  return (
    <Button
      variant="ghost"
      size="icon"
      className="relative"
      onClick={() => onRefresh && onRefresh()} // Allow parent to refresh the count
    >
      {count > 0 ? (
        <Bell className="h-5 w-5 text-red-500" />
      ) : (
        <Bell className="h-5 w-5" />
      )}
      {count > 0 && (
        <Badge
          variant="destructive"
          className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs rounded-full"
        >
          {count}
        </Badge>
      )}
    </Button>
  );
}