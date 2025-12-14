import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  // ⚠️ WE ARE HARDCODING KEYS HERE TO FORCE IT TO WORK
  const supabase = createServerClient(
    "https://jzekhrjccqdzdcsvllbk.supabase.co",
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp6ZWtocmpjY3FkemRjc3ZsbGJrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU3MTIxMDUsImV4cCI6MjA4MTI4ODEwNX0.NthujvaYONnOmcKCJD34eSTb5SMNt-BUNEsjRh44cvc",
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            request.cookies.set(name, value)
          );

          response = NextResponse.next({
            request,
          });

          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Refresh Session
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // 1. Protect Routes
  if (!user) {
    // If user is NOT logged in, and NOT on login page, redirect to Login
    if (
      !request.nextUrl.pathname.startsWith("/login") &&
      !request.nextUrl.pathname.startsWith("/auth")
    ) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
  }

  // 2. Redirect Logged-in Users
  if (user && request.nextUrl.pathname.startsWith("/login")) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api).*)"],
};
