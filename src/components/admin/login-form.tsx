"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { browserClient } from "@/lib/supabase/browser";

export function LoginForm({ next, disabled }: { next: string; disabled: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const { error: err } = await browserClient().auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (err) {
      setError(err.message === "Invalid login credentials" ? "That email and password don't match. Check for typos and try again." : err.message);
      return;
    }
    router.replace(next);
    router.refresh();
  };

  const reset = async () => {
    setError(null);
    if (!email.trim()) {
      setError("Enter your email first, then click “Forgot password”.");
      return;
    }
    setBusy(true);
    await browserClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/admin/auth/callback?next=/admin/settings%23password`,
    });
    setBusy(false);
    // Same message either way, so the form doesn't reveal which emails exist.
    setNotice("If that email belongs to the owner account, a reset link is on its way.");
  };

  return (
    <form onSubmit={signIn} className="mt-6 space-y-4" noValidate>
      <Field label="Email" htmlFor="login-email">
        <Input id="login-email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} disabled={disabled} />
      </Field>
      <Field label="Password" htmlFor="login-password">
        <Input
          id="login-password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={disabled}
        />
      </Field>
      {error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm text-success">
          {notice}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={busy || disabled}>
        {busy && <Loader2 className="size-4 animate-spin" aria-hidden />} Sign in
      </Button>
      <button type="button" onClick={reset} disabled={busy || disabled} className="w-full text-center text-sm font-semibold text-forest hover:underline disabled:opacity-50">
        Forgot password?
      </button>
    </form>
  );
}
