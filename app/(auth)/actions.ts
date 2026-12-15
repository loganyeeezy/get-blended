"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export type AuthState = {
  error?: string;
  // Shown instead of the form, e.g. "check your email".
  notice?: string;
  values?: Record<string, string>;
};

// Where the confirmation email's link should send people back to.
async function confirmUrl(next: string) {
  const h = await headers();
  const origin =
    h.get("origin") ??
    `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  return `${origin}/auth/confirm?next=${encodeURIComponent(next)}`;
}

// Only follow redirects to pages on this site.
function safeNext(next: FormDataEntryValue | null) {
  const v = typeof next === "string" ? next : "";
  return v.startsWith("/") && !v.startsWith("//") ? v : "/";
}

export async function login(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) {
    return { error: "Enter your email and password.", values: { email } };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error?.code === "email_not_confirmed") {
    const { error: resendError } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: await confirmUrl(safeNext(formData.get("next"))) },
    });
    return {
      error: resendError
        ? "Confirm your email first. Use the link we emailed you when you signed up."
        : "Confirm your email first. We just sent you a new link.",
      values: { email },
    };
  }
  if (error) {
    return { error: "That email and password don't match.", values: { email } };
  }

  revalidatePath("/", "layout");
  redirect(safeNext(formData.get("next")));
}

export async function signup(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const fullName = String(formData.get("full_name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const values = { full_name: fullName, phone, email };

  if (!fullName || !email || !password) {
    return { error: "Name, email and password are required.", values };
  }
  if (password.length < 6) {
    return { error: "Password must be at least 6 characters.", values };
  }

  const next = safeNext(formData.get("next"));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, phone },
      emailRedirectTo: await confirmUrl(next),
    },
  });
  if (error) return { error: error.message, values };
  if (!data.session) {
    // Email confirmation is on: they log in by clicking the link we sent.
    return {
      notice: `We sent a confirmation link to ${email}. Click it to finish signing up. It may take a minute, and check your spam folder.`,
      values,
    };
  }

  revalidatePath("/", "layout");
  redirect(next);
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}
