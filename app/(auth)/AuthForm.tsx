"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, signup, type AuthState } from "./actions";

export default function AuthForm({
  mode,
  next,
}: {
  mode: "login" | "signup";
  next: string;
}) {
  const [state, action, pending] = useActionState<AuthState, FormData>(
    mode === "login" ? login : signup,
    {},
  );
  const v = state.values ?? {};
  const otherHref = `${mode === "login" ? "/signup" : "/login"}${
    next !== "/" ? `?next=${encodeURIComponent(next)}` : ""
  }`;

  return (
    <div className="mx-auto w-full max-w-sm px-5 py-16">
      <p className="eyebrow">{mode === "login" ? "Welcome back" : "New here"}</p>
      <h1 className="h2 mt-2">{mode === "login" ? "Log in" : "Create an account"}</h1>
      <p className="mt-2 text-sm text-muted">
        {mode === "login"
          ? "Log in to book and manage your appointments."
          : "One quick account to book, reschedule and leave reviews."}
      </p>

      <form action={action} className="mt-8 space-y-4">
        <input type="hidden" name="next" value={next} />
        {mode === "signup" && (
          <>
            <div>
              <label className="label" htmlFor="full_name">Full name</label>
              <input className="input" id="full_name" name="full_name" autoComplete="name" defaultValue={v.full_name} required />
            </div>
            <div>
              <label className="label" htmlFor="phone">
                Phone <span className="font-normal text-muted">(optional)</span>
              </label>
              <input className="input" id="phone" name="phone" type="tel" autoComplete="tel" defaultValue={v.phone} />
            </div>
          </>
        )}
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input className="input" id="email" name="email" type="email" autoComplete="email" defaultValue={v.email} required />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input
            className="input"
            id="password"
            name="password"
            type="password"
            minLength={6}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            required
          />
        </div>

        {state.error && (
          <p role="alert" className="rounded-xl bg-accent/10 px-3.5 py-2.5 text-sm text-foreground">
            {state.error}
          </p>
        )}

        <button className="btn-primary w-full" disabled={pending}>
          {pending ? "One moment…" : mode === "login" ? "Log in" : "Create account"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {mode === "login" ? "No account yet? " : "Already have an account? "}
        <Link href={otherHref} className="font-semibold text-foreground underline underline-offset-4">
          {mode === "login" ? "Sign up" : "Log in"}
        </Link>
      </p>
    </div>
  );
}
