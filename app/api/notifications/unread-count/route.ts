import { NextRequest } from 'next/server';
import { createClient } from "@/lib/supabase/server";
import { cookies } from 'next/headers';

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return new Response(JSON.stringify({ count: 0, types: {} }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Get count
    const { count, error: countError } = await supabase
      .from("notifications")
      .select("*", { count: 'exact', head: true })
      .eq("user_id", user.id)
      .eq("read", false);

    if (countError) {
      console.error("Error fetching unread notification count:", countError);
      return new Response(JSON.stringify({ count: 0, types: {}, error: countError.message }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Get types
    const { data: typeData, error: typeError } = await supabase
      .from("notifications")
      .select("type")
      .eq("user_id", user.id)
      .eq("read", false);

    if (typeError) {
      console.error("Error fetching unread notification types:", typeError);
      return new Response(JSON.stringify({ count: count || 0, types: {}, error: typeError.message }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Count occurrences of each type
    const typeCounts: { [key: string]: number } = {};
    if (typeData) {
      typeData.forEach(notification => {
        if (notification.type) {
          typeCounts[notification.type] = (typeCounts[notification.type] || 0) + 1;
        }
      });
    }

    return new Response(JSON.stringify({
      count: count || 0,
      types: typeCounts
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error("Unexpected error in API route:", error);
    return new Response(JSON.stringify({ count: 0, types: {}, error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}