import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { IS_DEMO } from "@/lib/env";
import { serverClient } from "@/lib/supabase/server";

export function isOwner(user: User | null): boolean {
  return user?.app_metadata?.role === "owner";
}

/** Use at the top of every admin page and server action. RLS enforces the same rule in the database. */
export async function requireOwner() {
  if (IS_DEMO) redirect("/admin/login?e=setup");
  const supabase = await serverClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");
  if (!isOwner(user)) redirect("/admin/login?e=forbidden");
  return { supabase, user };
}

/** Variant for server actions: returns an error instead of redirecting. */
export type OwnerCheck = { error: string } | { supabase: SupabaseClient; user: User };

export async function ownerOrError(): Promise<OwnerCheck> {
  if (IS_DEMO) return { error: "Supabase is not connected yet." };
  const supabase = await serverClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !isOwner(user)) return { error: "Your session has expired. Please sign in again." };
  return { supabase, user };
}
