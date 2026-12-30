import { requireUser } from "@/lib/invoice/auth";
import { emptyItem, type InvoiceData, nextInvoiceNo, todayIso } from "@/lib/invoice/model";
import { loadInvoice, usedInvoiceNumbers, validId } from "@/lib/invoice/records";
import { loadSettings } from "@/lib/invoice/settings";
import { AdminNav } from "@/components/invoice/AdminNav";
import { InvoiceEditor } from "@/components/invoice/InvoiceEditor";

export default async function InvoiceDeskPage({ searchParams }: { searchParams: Promise<{ id?: string; from?: string }> }) {
  const user = await requireUser();
  const params = await searchParams;
  const settings = await loadSettings();
  const editingId = validId(params.id) ? params.id : null;
  // Numbers other saved invoices already use, so a new invoice gets the next free one for its date.
  const usedNumbers = await usedInvoiceNumbers(editingId);
  const nextNumber = nextInvoiceNo(todayIso(), usedNumbers);
  const d = settings.defaults;

  let recordId: string | null = null;
  let initial: InvoiceData | null = null;
  if (validId(params.id)) {
    initial = await loadInvoice(params.id);
    if (initial) recordId = params.id;
  } else if (validId(params.from)) {
    const source = await loadInvoice(params.from);
    if (source) initial = { ...source, invoiceNo: nextNumber, date: todayIso() };
  }
  if (initial) initial = { ...initial, items: [...initial.items.map((it, i) => ({ ...it, id: `s${i}` })), emptyItem()] };

  const fresh: InvoiceData = {
    style: d.style ?? "standard",
    title: d.title,
    business: d.business,
    to: "",
    invoiceNo: nextNumber,
    date: todayIso(),
    currency: d.currency,
    items: [emptyItem(), emptyItem(), emptyItem()],
    subtotal: "",
    total: "",
    amountDue: "",
    payment: d.payment,
    noteTitle: d.noteTitle,
    note: d.note,
    heading: "",
    body: "",
    textScale: 1,
    spacing: 1,
    boldAll: false,
    textColor: "",
    accentColor: "",
    totalColor: "",
  };

  return (
    <>
      <AdminNav user={user} current="/invoice" />
      <InvoiceEditor
        key={recordId ?? params.from ?? "new"}
        initial={initial ?? fresh}
        recordId={recordId}
        defaults={d}
        isAdmin={user.role === "admin"}
        aiEnabled={Boolean(process.env.ANTHROPIC_API_KEY)}
        usedNumbers={usedNumbers}
      />
    </>
  );
}
