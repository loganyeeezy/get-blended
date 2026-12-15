// A one-line message shown after an action, e.g. ?ok=... or ?error=... in the URL.
export default function Notice({ ok, error }: { ok?: string; error?: string }) {
  if (!ok && !error) return null;
  return (
    <p
      role={error ? "alert" : "status"}
      className={`mb-6 rounded-xl px-4 py-3 text-sm ${
        error ? "bg-accent/10 text-foreground" : "bg-foreground text-background"
      }`}
    >
      {error ?? ok}
    </p>
  );
}

export function param(v: string | string[] | undefined) {
  return typeof v === "string" ? v : undefined;
}
