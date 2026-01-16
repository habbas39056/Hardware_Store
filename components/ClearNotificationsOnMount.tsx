"use client";

import { useEffect } from "react";

interface ClearNotificationsOnMountProps {
  type: string | string[]; // The type(s) of notifications to clear (e.g., "new_po", "new_grn", or ["new_po", "po_approved"])
}

export default function ClearNotificationsOnMount({ type }: ClearNotificationsOnMountProps) {
  useEffect(() => {
    // Mark notifications of this type as read when the component mounts
    const markAsRead = async () => {
      try {
        // Handle both single type and array of types
        const typesToClear = Array.isArray(type) ? type : [type];

        for (const notificationType of typesToClear) {
          const response = await fetch('/api/notifications/mark-read', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ type: notificationType }),
          });

          if (!response.ok) {
            console.error(`Failed to mark ${notificationType} notifications as read:`, await response.text());
          }
        }
      } catch (error) {
        console.error('Error marking notifications as read:', error);
      }
    };

    markAsRead();
  }, [type]); // Only run when the type prop changes

  return null; // This component doesn't render anything
}