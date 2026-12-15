import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/data";
import AuthForm from "../AuthForm";

export default async function Page({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  const target = typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  if (await getCurrentUser()) redirect(target);
  return <AuthForm mode="login" next={target} />;
}
