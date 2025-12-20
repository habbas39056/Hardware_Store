/**
 * Role-based access control middleware functions
 */

import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Checks if the current user has admin role
 * @returns Promise<boolean> indicating if user is admin
 */
export async function isAdmin(): Promise<boolean> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return false;
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (error || !profile) {
    return false;
  }

  return profile.role === "admin";
}

/**
 * Checks if the current user has store_user role
 * @returns Promise<boolean> indicating if user is store user
 */
export async function isStoreUser(): Promise<boolean> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return false;
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (error || !profile) {
    return false;
  }

  return profile.role === "store_user";
}

/**
 * Gets the current user's role
 * @returns Promise<string | null> the user's role or null if not authenticated
 */
export async function getUserRole(): Promise<string | null> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (error || !profile) {
    return null;
  }

  return profile.role;
}

/**
 * Gets the current user's store ID
 * @returns Promise<string | null> the user's store ID or null if not applicable
 */
export async function getUserStoreId(): Promise<string | null> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("store_id")
    .eq("id", user.id)
    .single();

  if (error || !profile || !profile.store_id) {
    return null;
  }

  return profile.store_id;
}

/**
 * Middleware function to check if user has admin role
 * Redirects to login if not authenticated or to home if not admin
 */
export async function requireAdmin(request: NextRequest): Promise<NextResponse> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    // Not authenticated, redirect to login
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (error || !profile || profile.role !== "admin") {
    // User is not an admin, redirect to home (which will redirect based on role)
    return NextResponse.redirect(new URL("/", request.url));
  }

  // User is admin, continue
  return NextResponse.next();
}

/**
 * Middleware function to check if user has store_user role
 * Redirects to login if not authenticated or to home if not store user
 */
export async function requireStoreUser(request: NextRequest): Promise<NextResponse> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    // Not authenticated, redirect to login
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (error || !profile || profile.role !== "store_user") {
    // User is not a store user, redirect to home (which will redirect based on role)
    return NextResponse.redirect(new URL("/", request.url));
  }

  // User is store user, continue
  return NextResponse.next();
}

/**
 * Middleware function to ensure user has a valid profile
 * Redirects to appropriate setup page if profile is missing
 */
export async function requireValidProfile(request: NextRequest): Promise<NextResponse> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    // Not authenticated, redirect to login
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role, store_id")
    .eq("id", user.id)
    .single();

  if (error || !profile) {
    // Profile doesn't exist, redirect to setup page or show error
    // In the original code, it showed a page with instructions to add profile in Supabase dashboard
    return NextResponse.redirect(new URL("/", request.url));
  }

  // Profile exists, continue
  return NextResponse.next();
}