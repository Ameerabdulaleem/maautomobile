import { requireUser } from "@/lib/invoice/auth";
import { listInvoices } from "@/lib/invoice/records";
import { AdminNav } from "@/components/invoice/AdminNav";
import { HistoryList } from "@/components/invoice/HistoryList";

export default async function HistoryPage() {
  const user = await requireUser();
  const invoices = await listInvoices();
  return (
    <>
      <AdminNav user={user} current="/invoice/history" />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-2xl font-semibold">Saved invoices</h1>
        <p className="mb-5 mt-1 text-sm text-ink/60">
          Every invoice you save or download is kept here. Open one to edit it or download it again, or copy it to start a new one.
        </p>
        <HistoryList invoices={invoices} />
      </main>
    </>
  );
}
