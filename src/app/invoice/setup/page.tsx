import { redirect } from "next/navigation";
import { hasAnyAdmin, setupAllowedHere } from "@/lib/invoice/auth";
import { storeConfigured } from "@/lib/invoice/store";
import { SetupForm } from "@/components/invoice/AuthForms";
import { Shell } from "@/components/invoice/Shell";

export default async function SetupPage() {
  if (!storeConfigured()) return <Shell><p>The private storage is not connected yet.</p></Shell>;
  if (await hasAnyAdmin()) redirect("/invoice/login");
  if (!setupAllowedHere())
    return (
      <Shell>
        <h1 className="text-xl font-semibold">Setup is closed here</h1>
        <p className="mt-2 text-sm text-ink/70">The first admin login can only be made on the private preview link.</p>
      </Shell>
    );
  return (
    <Shell>
      <h1 className="text-xl font-semibold">Set up your admin login</h1>
      <p className="mb-5 mt-1 text-sm text-ink/60">This works once. After this, only you can add other people.</p>
      <SetupForm />
    </Shell>
  );
}
