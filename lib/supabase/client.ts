import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  // ⚠️ HARDCODED KEYS (Temporary fix to unblock you)
  return createBrowserClient(
    "https://jzekhrjccqdzdcsvllbk.supabase.co",
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp6ZWtocmpjY3FkemRjc3ZsbGJrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU3MTIxMDUsImV4cCI6MjA4MTI4ODEwNX0.NthujvaYONnOmcKCJD34eSTb5SMNt-BUNEsjRh44cvc"
  );
}
