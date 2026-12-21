import { redirect } from "next/navigation";
import { currentUser, hasAnyAdmin, setupAllowedHere } from "@/lib/invoice/auth";
import { storeConfigured } from "@/lib/invoice/store";
import { LoginForm } from "@/components/invoice/AuthForms";
import { Shell } from "@/components/invoice/Shell";

export default async function LoginPage() {
  if (!storeConfigured()) return <Shell><p>The private storage is not connected yet.</p></Shell>;
  if (await currentUser()) redirect("/invoice");
  if (!(await hasAnyAdmin()) && setupAllowedHere()) redirect("/invoice/setup");
  return (
    <Shell>
      <h1 className="text-xl font-semibold">Sign in</h1>
      <p className="mb-5 mt-1 text-sm text-ink/60">This page is private to MA Automobile staff.</p>
      <LoginForm />
    </Shell>
  );
}
