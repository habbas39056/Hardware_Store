import { NextRequest } from 'next/server';
import { createClient } from "@/lib/supabase/server";
import { markNotificationsByTypeAsRead } from "@/lib/notification-service";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return new Response(JSON.stringify({ success: false, error: "Unauthorized" }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const { type } = await request.json();

    if (!type) {
      return new Response(JSON.stringify({ success: false, error: "Type is required" }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const success = await markNotificationsByTypeAsRead(user.id, type);

    if (success) {
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } else {
      return new Response(JSON.stringify({ success: false, error: "Failed to mark notifications as read" }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  } catch (error) {
    console.error("Error in mark-read API route:", error);
    return new Response(JSON.stringify({ success: false, error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}