"use client";

import { useState, useEffect } from "react";
import { Bell, Mail, MailOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getUnreadNotifications, markAllNotificationsAsRead } from "@/lib/notification-service";
import { Notification } from "@/types/supabase";

export default function NotificationBadge() {
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // Load unread notifications
  const loadNotifications = async () => {
    setLoading(true);
    try {
      // Get user ID from auth (in a real implementation, you'd get this from auth context)
      const token = localStorage.getItem('sb-auth-token');

      // For now, we'll use a placeholder - in a real app you'd get the user ID properly
      // This would typically come from an auth provider or context
      const user = JSON.parse(localStorage.getItem('sb-user') || '{}');
      if (user?.id) {
        const unread = await getUnreadNotifications(user.id);
        setNotifications(unread);
        setUnreadCount(unread.length);
      }
    } catch (error) {
      console.error("Error loading notifications:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();

    // Refresh notifications every 30 seconds
    const interval = setInterval(loadNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleMarkAllAsRead = async () => {
    try {
      // Get user ID from auth
      const user = JSON.parse(localStorage.getItem('sb-user') || '{}');
      if (user?.id) {
        await markAllNotificationsAsRead(user.id);
        setUnreadCount(0);
        setNotifications([]);
        setDropdownOpen(false);
      }
    } catch (error) {
      console.error("Error marking notifications as read:", error);
    }
  };

  const toggleDropdown = () => {
    setDropdownOpen(!dropdownOpen);
    if (!dropdownOpen && unreadCount > 0) {
      // Mark as read when opening dropdown
      handleMarkAllAsRead();
    }
  };

  return (
    <div className="relative">
      <Button
        variant="ghost"
        size="icon"
        className="relative"
        onClick={toggleDropdown}
      >
        {unreadCount > 0 ? (
          <Bell className="h-5 w-5 text-red-500" />
        ) : (
          <Bell className="h-5 w-5" />
        )}
        {unreadCount > 0 && (
          <Badge
            variant="destructive"
            className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs rounded-full"
          >
            {unreadCount}
          </Badge>
        )}
      </Button>

      {dropdownOpen && (
        <div className="absolute right-0 mt-2 w-80 bg-white rounded-md shadow-lg border z-50">
          <div className="p-4 border-b">
            <div className="flex justify-between items-center">
              <h3 className="font-semibold">Notifications</h3>
              {unreadCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleMarkAllAsRead}
                  disabled={loading}
                >
                  Mark all as read
                </Button>
              )}
            </div>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="p-4 text-center text-gray-500">
                No notifications
              </div>
            ) : (
              <div className="divide-y">
                {notifications.map((notification) => (
                  <div key={notification.id} className="p-4 hover:bg-gray-50">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5">
                        {notification.read ? (
                          <MailOpen className="h-4 w-4 text-gray-400" />
                        ) : (
                          <Mail className="h-4 w-4 text-blue-500" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium text-sm">{notification.title}</h4>
                        <p className="text-sm text-gray-600 mt-1">{notification.message}</p>
                        <p className="text-xs text-gray-400 mt-2">
                          {new Date(notification.created_at).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Close dropdown when clicking outside */}
      {dropdownOpen && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setDropdownOpen(false)}
        ></div>
      )}
    </div>
  );
}