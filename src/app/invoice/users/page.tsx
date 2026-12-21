import { listUsers, requireAdmin } from "@/lib/invoice/auth";
import { removeUserAction } from "../actions";
import { AdminNav } from "@/components/invoice/AdminNav";
import { AddUserForm, ResetPasswordForm } from "@/components/invoice/AuthForms";
import { ConfirmButton } from "@/components/invoice/ConfirmButton";
import { cardCls } from "@/components/invoice/ui";

export default async function UsersPage() {
  const me = await requireAdmin();
  const users = await listUsers();
  return (
    <>
      <AdminNav user={me} current="/invoice/users" />
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        <div>
          <h1 className="text-2xl font-semibold">Users</h1>
          <p className="mt-1 text-sm text-ink/60">Add the people who can make invoices, set or reset their passwords, or remove them.</p>
        </div>
        <section className={cardCls}>
          <h2 className="mb-4 font-semibold">Add a user</h2>
          <AddUserForm />
        </section>
        <section className="space-y-3">
          {users.map((u) => (
            <details key={u.id} className={cardCls}>
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-50 font-semibold text-brand-700">
                  {(u.name || u.username).slice(0, 1).toUpperCase()}
                </span>
                <span className="min-w-0">
                  <span className="block font-medium">{u.name || u.username}</span>
                  <span className="block truncate text-sm text-ink/55">{u.username}</span>
                </span>
                <span className="ml-auto rounded-full bg-black/5 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-ink/60">
                  {u.role === "admin" ? "Admin" : "Invoices"}
                </span>
                <span className="text-sm text-brand-700">Manage</span>
              </summary>
              <ResetPasswordForm userId={u.id} username={u.username} />
              {u.id !== me.id ? (
                <form action={removeUserAction} className="mt-3 border-t border-black/5 pt-3">
                  <input type="hidden" name="userId" value={u.id} />
                  <ConfirmButton
                    message={`Remove ${u.username}? They will be signed out and can no longer make invoices.`}
                    className="text-sm font-semibold text-red-600 hover:underline"
                  >
                    Remove this user
                  </ConfirmButton>
                </form>
              ) : (
                <p className="mt-3 border-t border-black/5 pt-3 text-xs text-ink/50">This is you. You can&apos;t remove your own account.</p>
              )}
            </details>
          ))}
        </section>
      </main>
    </>
  );
}
