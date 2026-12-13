import type { Metadata } from "next";
import { Logo } from "@/components/brand/logo";
import { LoginForm } from "@/components/admin/login-form";
import { IS_DEMO } from "@/lib/env";

export const metadata: Metadata = { title: "Sign in" };

const MESSAGES: Record<string, string> = {
  forbidden: "This account isn't set up as the site owner. See the README, step “Create the owner user”.",
  setup: "Supabase isn't connected yet. Add the Supabase environment variables to use the admin.",
  link: "That sign-in link has expired. Request a new one.",
};

export default async function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  const sp = await searchParams;
  const e = typeof sp.e === "string" ? sp.e : undefined;
  const next = typeof sp.next === "string" && sp.next.startsWith("/admin") ? sp.next : "/admin";
  return (
    <main className="flex min-h-dvh items-center justify-center bg-paper px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <div className="paper-card p-6 sm:p-8">
          <h1 className="font-display text-2xl">Sign in</h1>
          <p className="mt-1 text-sm text-ink-muted">Owner access to products, prices and enquiries.</p>
          {(e || IS_DEMO) && (
            <p role="alert" className="mt-4 rounded-control bg-warning-soft p-3 text-sm text-ink">
              {MESSAGES[IS_DEMO ? "setup" : (e ?? "")] ?? "Please sign in again."}
            </p>
          )}
          <LoginForm next={next} disabled={IS_DEMO} />
        </div>
      </div>
    </main>
  );
}
