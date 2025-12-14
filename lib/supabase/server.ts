import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();

  // ⚠️ HARDCODED KEYS (Matching your other files)
  return createServerClient(
    "https://jzekhrjccqdzdcsvllbk.supabase.co",
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp6ZWtocmpjY3FkemRjc3ZsbGJrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU3MTIxMDUsImV4cCI6MjA4MTI4ODEwNX0.NthujvaYONnOmcKCJD34eSTb5SMNt-BUNEsjRh44cvc",
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // The `setAll` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing
            // user sessions.
          }
        },
      },
    }
  );
}
