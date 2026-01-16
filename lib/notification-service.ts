"use server";

import { createClient } from "@/lib/supabase/server";
import { Notification } from "@/types/supabase";

export async function sendNotification(
  userId: string,
  type: string,
  title: string,
  message: string,
  metadata?: any
): Promise<{ success: boolean; error?: string; notificationId?: string }> {
  const supabase = await createClient();

  try {
    const { data, error } = await supabase
      .from("notifications")
      .insert([
        {
          user_id: userId,
          type,
          title,
          message,
          metadata: metadata || {},
        },
      ])
      .select()
      .single();

    if (error) {
      console.error("Error sending notification:", error);
      return { success: false, error: error.message };
    }

    return { success: true, notificationId: data.id };
  } catch (error) {
    console.error("Unexpected error sending notification:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred"
    };
  }
}

export async function getUnreadNotifications(userId: string): Promise<Notification[]> {
  const supabase = await createClient();

  try {
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .eq("read", false)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching unread notifications:", error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error("Unexpected error fetching unread notifications:", error);
    return [];
  }
}

export async function markNotificationAsRead(notificationId: string): Promise<boolean> {
  const supabase = await createClient();

  try {
    const { error } = await supabase
      .from("notifications")
      .update({ read: true })
      .eq("id", notificationId);

    if (error) {
      console.error("Error marking notification as read:", error);
      return false;
    }

    return true;
  } catch (error) {
    console.error("Unexpected error marking notification as read:", error);
    return false;
  }
}

export async function markAllNotificationsAsRead(userId: string): Promise<boolean> {
  const supabase = await createClient();

  try {
    const { error } = await supabase
      .from("notifications")
      .update({ read: true })
      .eq("user_id", userId)
      .eq("read", false);

    if (error) {
      console.error("Error marking all notifications as read:", error);
      return false;
    }

    return true;
  } catch (error) {
    console.error("Unexpected error marking all notifications as read:", error);
    return false;
  }
}

export async function markNotificationsByTypeAsRead(userId: string, type: string): Promise<boolean> {
  const supabase = await createClient();

  try {
    const { error } = await supabase
      .from("notifications")
      .update({ read: true })
      .eq("user_id", userId)
      .eq("type", type)
      .eq("read", false);

    if (error) {
      console.error(`Error marking ${type} notifications as read:`, error);
      return false;
    }

    return true;
  } catch (error) {
    console.error(`Unexpected error marking ${type} notifications as read:`, error);
    return false;
  }
}

export async function getUnreadNotificationCount(): Promise<number> {
  const supabase = await createClient();

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return 0;
    }

    const { count, error } = await supabase
      .from("notifications")
      .select("*", { count: 'exact', head: true })
      .eq("user_id", user.id)
      .eq("read", false);

    if (error) {
      console.error("Error fetching unread notification count:", error);
      return 0;
    }

    return count || 0;
  } catch (error) {
    console.error("Unexpected error getting unread notification count:", error);
    return 0;
  }
}

export async function getUnreadNotificationTypes(): Promise<{ [key: string]: number }> {
  const supabase = await createClient();

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return {};
    }

    const { data, error } = await supabase
      .from("notifications")
      .select("type")
      .eq("user_id", user.id)
      .eq("read", false);

    if (error) {
      console.error("Error fetching unread notification types:", error);
      return {};
    }

    // Count occurrences of each type
    const typeCounts: { [key: string]: number } = {};
    if (data) {
      data.forEach(notification => {
        if (notification.type) {
          typeCounts[notification.type] = (typeCounts[notification.type] || 0) + 1;
        }
      });
    }

    return typeCounts;
  } catch (error) {
    console.error("Unexpected error getting unread notification types:", error);
    return {};
  }
}