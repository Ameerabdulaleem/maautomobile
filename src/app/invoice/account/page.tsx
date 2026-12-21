import { requireUser } from "@/lib/invoice/auth";
import { AdminNav } from "@/components/invoice/AdminNav";
import { ChangePasswordForm } from "@/components/invoice/AuthForms";
import { cardCls } from "@/components/invoice/ui";

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <>
      <AdminNav user={user} current="/invoice/account" />
      <main className="mx-auto max-w-lg px-4 py-8">
        <h1 className="mb-1 text-2xl font-semibold">My password</h1>
        <p className="mb-5 text-sm text-ink/60">Signed in as {user.username}. Changing it signs you out on your other devices.</p>
        <div className={cardCls}>
          <ChangePasswordForm />
        </div>
      </main>
    </>
  );
}
