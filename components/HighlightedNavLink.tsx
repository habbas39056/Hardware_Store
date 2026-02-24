"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";

interface HighlightedNavLinkProps {
  href: string;
  icon: React.ElementType;
  label: string;
  isActive: boolean;
  notificationType?: string | string[]; // Type(s) of notification that should highlight this link
  children?: React.ReactNode;
}

export default function HighlightedNavLink({
  href,
  icon: Icon,
  label,
  isActive,
  notificationType,
  children
}: HighlightedNavLinkProps) {
  const pathname = usePathname();
  const [hasNotification, setHasNotification] = useState(false);

  useEffect(() => {
    // Check if there are notifications for this link's type
    const checkNotifications = async () => {
      if (!notificationType) {
        setHasNotification(false);
        return;
      }

      try {
        const response = await fetch('/api/notifications/unread-count');
        if (response.ok) {
          const data = await response.json();

          if (Array.isArray(notificationType)) {
            // Check if any of the notification types have unread notifications
            const hasAnyNotification = notificationType.some(type =>
              data.types && data.types[type] > 0
            );
            setHasNotification(hasAnyNotification);
          } else {
            // Check if the single notification type has unread notifications
            const hasTypeNotification = data.types && data.types[notificationType] > 0;
            setHasNotification(hasTypeNotification);
          }
        }
      } catch (error) {
        console.error('Error checking notifications:', error);
        setHasNotification(false);
      }
    };

    checkNotifications();

    // Refresh every 30 seconds
    const interval = setInterval(checkNotifications, 30000);
    return () => clearInterval(interval);
  }, [notificationType]);

  return (
    <Link
      href={href}
      className={`flex items-center gap-4 px-5 py-4 rounded-xl transition-all duration-200 group active:scale-[0.98] relative
        ${
          isActive
            ? "bg-blue-600 text-white shadow-lg shadow-blue-900/50" // Active Style
            : "text-slate-400 hover:bg-slate-800 hover:text-white" // Inactive Style
        }
        ${hasNotification && !isActive ? "ring-2 ring-yellow-400 ring-offset-2 ring-offset-slate-900" : ""}
      `}
    >
      {hasNotification && (
        <span className="absolute -top-1 -right-1 h-3 w-3 bg-yellow-400 rounded-full animate-pulse"></span>
      )}
      <Icon
        size={22}
        strokeWidth={2.5}
        className={`transition-colors ${
          isActive ? "text-white" : "text-slate-500 group-hover:text-white"
        }`}
      />
      <span className="font-bold uppercase tracking-wide text-sm">{label}</span>
      {children}
    </Link>
  );
}