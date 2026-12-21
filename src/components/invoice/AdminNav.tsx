import Link from "next/link";
import { logoutAction } from "@/app/invoice/actions";
import type { SessionUser } from "@/lib/invoice/auth";

const links = [
  { href: "/invoice", label: "New invoice" },
  { href: "/invoice/history", label: "Saved invoices" },
  { href: "/invoice/account", label: "My password" },
];

export function AdminNav({ user, current }: { user: SessionUser; current: string }) {
  const items = user.role === "admin" ? [...links, { href: "/invoice/users", label: "Users" }] : links;
  return (
    <header className="sticky top-0 z-30 border-b border-black/5 bg-white/90 backdrop-blur print:hidden">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <Link href="/invoice" className="flex items-center gap-2 font-semibold">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-white">MA</span>
          <span className="hidden sm:inline">Invoice desk</span>
        </Link>
        <nav className="order-3 -mx-1 flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto" aria-label="Invoice pages">
          {items.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={current === l.href ? "page" : undefined}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm transition ${
                current === l.href ? "bg-brand-600 text-white" : "text-ink/70 hover:bg-black/5"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="hidden text-ink/60 md:inline">{user.name || user.username}</span>
          <form action={logoutAction}>
            <button className="rounded-full border border-black/10 px-3 py-1.5 hover:bg-black/5">Sign out</button>
          </form>
        </div>
      </div>
    </header>
  );
}
