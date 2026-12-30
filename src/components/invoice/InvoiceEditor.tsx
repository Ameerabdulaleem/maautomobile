"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { saveDefaultsAction, saveInvoiceAction } from "@/app/invoice/actions";
import {
  computeTotals,
  CURRENCIES,
  emptyItem,
  formatMoney,
  type InvoiceData,
  type InvoiceDefaults,
  type InvoiceItem,
  itemAmount,
  newItemId,
  nextInvoiceNo,
  pairNameAndPriceLists,
  parsePastedItems,
  defaultColors,
  pdfFileName,
  planFor,
  SPACINGS,
  STYLES,
  TEMPLATE_DEFAULTS,
  TEXT_SIZES,
  themeOf,
  todayIso,
} from "@/lib/invoice/model";
import { InvoicePage } from "./InvoiceSheet";
import { btnGhost, btnPrimary, cardCls, inputCls, labelCls } from "./ui";

type Props = {
  initial: InvoiceData;
  recordId: string | null;
  defaults: InvoiceDefaults;
  isAdmin: boolean;
  aiEnabled: boolean;
  usedNumbers: string[];
};

type Format = "pdf" | "png" | "jpeg";

export function InvoiceEditor({ initial, recordId: initialId, defaults, isAdmin, aiEnabled, usedNumbers }: Props) {
  const [data, setData] = useState<InvoiceData>(initial);
  const [recordId, setRecordId] = useState<string | null>(initialId);
  // A new invoice takes its number from its date and follows the date until a number is typed by hand.
  const nextNumber = useMemo(() => nextInvoiceNo(data.date, usedNumbers), [data.date, usedNumbers]);
  const [autoNumber, setAutoNumber] = useState(!initialId && initial.invoiceNo === nextInvoiceNo(initial.date, usedNumbers));
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState<{ tone: "ok" | "error" | "info"; text: string } | null>(null);
  const [busy, setBusy] = useState<Format | "save" | "ai" | null>(null);
  const [paste, setPaste] = useState("");
  const [nameList, setNameList] = useState("");
  const [priceList, setPriceList] = useState("");
  const [, startTransition] = useTransition();
  const router = useRouter();

  const totals = useMemo(() => computeTotals(data), [data]);
  const pages = useMemo(() => planFor(data), [data]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function update(change: (d: InvoiceData) => InvoiceData) {
    setData((d) => change(d));
    setDirty(true);
  }
  const set = <K extends keyof InvoiceData>(key: K, value: InvoiceData[K]) => update((d) => ({ ...d, [key]: value }));
  /** Changing the date of a new invoice moves its number to match, unless a number was typed by hand. */
  const setDate = (value: string) =>
    update((d) => ({ ...d, date: value, invoiceNo: autoNumber && !recordId ? nextInvoiceNo(value, usedNumbers) : d.invoiceNo }));
  const setBusiness = (key: keyof InvoiceData["business"], value: string) =>
    update((d) => ({ ...d, business: { ...d.business, [key]: value } }));
  const setPayment = (key: keyof InvoiceData["payment"], value: string) =>
    update((d) => ({ ...d, payment: { ...d.payment, [key]: value } }));
  const setItem = (id: string, key: keyof InvoiceItem, value: string) =>
    update((d) => ({ ...d, items: d.items.map((it) => (it.id === id ? { ...it, [key]: value } : it)) }));
  const toggleBold = (id: string) =>
    update((d) => ({ ...d, items: d.items.map((it) => (it.id === id ? { ...it, bold: !it.bold } : it)) }));
  const removeItem = (id: string) =>
    update((d) => {
      const items = d.items.filter((it) => it.id !== id);
      return { ...d, items: items.length ? items : [emptyItem()] };
    });
  const moveItem = (id: string, dir: -1 | 1) =>
    update((d) => {
      const items = [...d.items];
      const i = items.findIndex((it) => it.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= items.length) return d;
      [items[i], items[j]] = [items[j], items[i]];
      return { ...d, items };
    });
  const addItem = () => update((d) => ({ ...d, items: [...d.items, emptyItem()] }));

  const filledItems = (d: InvoiceData) => d.items.filter((it) => it.description.trim() || it.price.trim() || it.amount.trim());

  /**
   * Pasted text stays in its box, so it can be added to and filled again. A second
   * fill only adds lines whose item is not on the invoice yet (matched by name),
   * and never removes or changes rows already there.
   */
  function onlyNewRows(existing: InvoiceItem[], rows: InvoiceItem[]): InvoiceItem[] {
    const key = (it: InvoiceItem) => it.description.trim().toLowerCase().replace(/\s+/g, " ");
    const have = new Map<string, number>();
    for (const it of existing) if (key(it)) have.set(key(it), (have.get(key(it)) ?? 0) + 1);
    const fresh: InvoiceItem[] = [];
    for (const row of rows) {
      const k = key(row);
      const left = have.get(k) ?? 0;
      if (k && left > 0) have.set(k, left - 1);
      else fresh.push(row);
    }
    return fresh;
  }
  const addedText = (added: number, skipped: number) =>
    added === 0
      ? "Everything in the box is already on the invoice."
      : `Added ${added} item${added === 1 ? "" : "s"}.${skipped ? ` ${skipped} already on the invoice ${skipped === 1 ? "was" : "were"} left as ${skipped === 1 ? "it was" : "they were"}.` : ""} Please check them before you download.`;

  function addPastedRows(rows: InvoiceItem[], customer?: string) {
    if (!rows.length) {
      setStatus({ tone: "error", text: "I couldn't find any items in that message. Put one item and its price on each line." });
      return;
    }
    const kept = filledItems(data);
    const fresh = onlyNewRows(kept, rows);
    update((d) => ({ ...d, to: customer && !d.to.trim() ? customer : d.to, items: [...filledItems(d), ...onlyNewRows(filledItems(d), rows)] }));
    setStatus({ tone: "ok", text: addedText(fresh.length, rows.length - fresh.length) });
  }

  function fillFromTwoLists() {
    const result = pairNameAndPriceLists(nameList, priceList);
    if (!result.items.length) {
      setStatus({ tone: "error", text: "Paste at least one item name or price first." });
      return;
    }
    const fresh = onlyNewRows(filledItems(data), result.items);
    update((d) => ({ ...d, items: [...filledItems(d), ...onlyNewRows(filledItems(d), result.items)] }));
    const notes: string[] = [];
    if (result.prices > 0 && result.names !== result.prices) {
      notes.push(
        `The lists don't match: ${result.names} item name${result.names === 1 ? "" : "s"} and ${result.prices} price${result.prices === 1 ? "" : "s"}. They were paired from the top, so please check the rows at the end.`,
      );
    }
    if (result.unreadPrices) notes.push(`${result.unreadPrices} price${result.unreadPrices === 1 ? " wasn't" : "s weren't"} a number, so please check them.`);
    const summary = addedText(fresh.length, result.items.length - fresh.length);
    setStatus(notes.length ? { tone: "error", text: `${summary} ${notes.join(" ")}` } : { tone: "ok", text: summary });
  }

  async function readWithAi() {
    setBusy("ai");
    setStatus(null);
    try {
      const res = await fetch("/invoice/read-message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: paste }),
      });
      const body = (await res.json()) as { error?: string; customer?: string; items?: { description: string; quantity: string; price: string }[] };
      if (!res.ok) throw new Error(body.error || "The AI reader failed.");
      addPastedRows(
        (body.items ?? []).map((i) => ({ id: newItemId(), description: i.description, quantity: i.quantity, price: i.price, amount: "" })),
        body.customer,
      );
    } catch (e) {
      setStatus({ tone: "error", text: e instanceof Error ? e.message : "The AI reader failed." });
    } finally {
      setBusy(null);
    }
  }

  function cleaned(): InvoiceData {
    const items = filledItems(data);
    return { ...data, items };
  }

  /** Saves the invoice. Returns the number it was saved under, or null if saving failed. */
  async function save(quiet = false): Promise<string | null> {
    setBusy((b) => b ?? "save");
    const result = await saveInvoiceAction(recordId, cleaned());
    setBusy((b) => (b === "save" ? null : b));
    if (result.error || !result.id) {
      setStatus({ tone: "error", text: result.error ?? "The invoice could not be saved." });
      return null;
    }
    const savedNo = result.invoiceNo ?? data.invoiceNo;
    if (savedNo !== data.invoiceNo) setData((d) => ({ ...d, invoiceNo: savedNo }));
    setRecordId(result.id);
    setDirty(false);
    window.history.replaceState(null, "", `/invoice?id=${result.id}`);
    if (!quiet) setStatus({ tone: "ok", text: "Saved. You'll find it under Saved invoices." });
    return savedNo;
  }

  async function download(format: Format) {
    setBusy(format);
    setStatus({ tone: "info", text: format === "pdf" ? "Making the PDF…" : "Making a sharp image…" });
    try {
      const savedNo = await save(true);
      const res = await fetch("/invoice/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format, invoice: { ...cleaned(), invoiceNo: savedNo ?? data.invoiceNo } }),
      });
      if (res.status === 401) {
        router.push("/invoice/login");
        return;
      }
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || "The file could not be made.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = pdfFileName(savedNo ?? data.invoiceNo).replace(/\.pdf$/, format === "pdf" ? ".pdf" : format === "png" ? ".png" : ".jpg");
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setStatus({ tone: "ok", text: "Downloaded and saved." });
    } catch (e) {
      setStatus({ tone: "error", text: e instanceof Error ? e.message : "The file could not be made." });
    } finally {
      setBusy(null);
    }
  }

  function startNew() {
    if (dirty && !window.confirm("Start a new invoice? Changes you haven't saved will be lost.")) return;
    setDirty(false);
    window.location.assign(new URL("/invoice", window.location.origin));
  }

  function saveAsDefaults() {
    startTransition(async () => {
      const res = await saveDefaultsAction({
        style: data.style,
        title: data.title,
        business: data.business,
        payment: data.payment,
        noteTitle: data.noteTitle,
        note: data.note,
        currency: data.currency,
      });
      setStatus({ tone: res.error ? "error" : "ok", text: res.error ?? res.ok ?? "Saved." });
    });
  }

  function applyDefaults(source: InvoiceDefaults) {
    update((d) => ({
      ...d,
      title: source.title,
      business: { ...source.business },
      payment: { ...source.payment },
      noteTitle: source.noteTitle,
      note: source.note,
    }));
  }

  return (
    <>
    <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] print:hidden">
      {/* ---------- Form ---------- */}
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="mr-auto text-2xl font-semibold">{recordId ? "Edit invoice" : "New invoice"}</h1>
          <button type="button" className={btnGhost} onClick={startNew}>
            New
          </button>
          <button type="button" className={btnPrimary} onClick={() => save()} disabled={busy !== null}>
            {busy === "save" ? "Saving…" : dirty ? "Save" : "Saved"}
          </button>
        </div>

        {status ? (
          <p
            role={status.tone === "error" ? "alert" : "status"}
            className={`rounded-xl px-3 py-2 text-sm ${
              status.tone === "error" ? "bg-red-50 text-red-700" : status.tone === "ok" ? "bg-brand-50 text-brand-800" : "bg-black/5 text-ink/70"
            }`}
          >
            {status.text}
          </p>
        ) : null}

        <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-white p-1.5 shadow-sm" role="radiogroup" aria-label="Invoice style">
          {STYLES.map((st) => (
            <button
              key={st.id}
              type="button"
              role="radio"
              aria-checked={data.style === st.id}
              onClick={() => set("style", st.id)}
              className={`rounded-xl px-2 py-2.5 text-xs font-semibold transition sm:text-sm ${
                data.style === st.id ? "bg-brand-600 text-white shadow" : "text-ink/70 hover:bg-black/5"
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        <section className={`${cardCls} grid gap-4 sm:grid-cols-2`}>
          <div className="sm:col-span-2">
            <label htmlFor="to" className={labelCls}>
              To (customer)
            </label>
            <textarea id="to" rows={2} value={data.to} onChange={(e) => set("to", e.target.value)} placeholder="Customer name, phone or address" className={inputCls} />
          </div>
          <div>
            <label htmlFor="no" className={labelCls}>
              Invoice No
            </label>
            <input
              id="no"
              value={data.invoiceNo}
              onChange={(e) => {
                setAutoNumber(false);
                set("invoiceNo", e.target.value);
              }}
              className={inputCls}
            />
            {!recordId && autoNumber ? <p className="mt-1 text-xs text-ink/50">Set from the date. Type here to use your own.</p> : null}
            {!recordId && !autoNumber ? (
              <button
                type="button"
                className="mt-1 text-xs text-brand-700 hover:underline"
                onClick={() => {
                  setAutoNumber(true);
                  set("invoiceNo", nextNumber);
                }}
              >
                Use next number ({nextNumber})
              </button>
            ) : null}
          </div>
          <div>
            <label htmlFor="date" className={labelCls}>
              Date
            </label>
            <div className="flex gap-2">
              <input id="date" type="date" value={/^\d{4}-\d{2}-\d{2}$/.test(data.date) ? data.date : ""} onChange={(e) => setDate(e.target.value)} className={inputCls} />
              <button type="button" className={`${btnGhost} px-3`} onClick={() => setDate(todayIso())}>
                Today
              </button>
            </div>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="cur" className={labelCls}>
              Currency
            </label>
            <select id="cur" value={data.currency} onChange={(e) => set("currency", e.target.value)} className={inputCls}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </section>

        {data.style === "letterhead" ? (
          <section className={`${cardCls} space-y-4`}>
            <p className="text-sm text-ink/60">
              The letterhead starts blank. Add a heading, some text, items, or nothing at all. The total shows only when there are items.
            </p>
            <TextField label="Heading (optional)" value={data.heading} onChange={(v) => set("heading", v)} />
            <TextArea label="Text (optional)" rows={5} value={data.body} onChange={(v) => set("body", v.slice(0, 3000))} />
          </section>
        ) : null}

        <section className={cardCls}>
          <h2 className="font-semibold">Paste a message</h2>
          <p className="mb-3 mt-1 text-sm text-ink/60">
            Paste a list like &ldquo;Back shocks 230,000&rdquo;, one item per line, and the items are filled in for you.
          </p>
          <textarea
            rows={4}
            value={paste}
            onChange={(e) => setPaste(e.target.value.slice(0, 8000))}
            placeholder={"• Back shocks 230,000\n• Engine oil 50,000\n• Labour 30,000"}
            aria-label="Pasted message"
            className={inputCls}
          />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" className={btnPrimary} disabled={!paste.trim()} onClick={() => addPastedRows(parsePastedItems(paste))}>
              Fill items from message
            </button>
            <button type="button" className={btnGhost} disabled={!aiEnabled || !paste.trim() || busy !== null} onClick={readWithAi}>
              {busy === "ai" ? "Reading…" : "Read with AI"}
            </button>
            {!aiEnabled ? <span className="text-xs text-ink/50">AI reading switches on once an AI key is added.</span> : null}
          </div>
        </section>

        <section className={cardCls}>
          <h2 className="font-semibold">Paste names and prices separately</h2>
          <p className="mb-3 mt-1 text-sm text-ink/60">
            Paste the item names in the first box and the prices in the second, one per line. Numbers like &ldquo;1.&rdquo; and bullets are
            removed, and each name is paired with the price on the same line. A line like &ldquo;Oil filter 10,000&rdquo; fills both. This
            works the same for all three styles.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="name-list" className={labelCls}>
                Item names
              </label>
              <textarea
                id="name-list"
                rows={6}
                value={nameList}
                onChange={(e) => setNameList(e.target.value.slice(0, 8000))}
                placeholder={"1. Oil filter\n2. Fuel pump\n3. Labour"}
                className={inputCls}
              />
              <p className="mt-1 text-xs text-ink/50">{countLines(nameList)} names</p>
            </div>
            <div>
              <label htmlFor="price-list" className={labelCls}>
                Prices
              </label>
              <textarea
                id="price-list"
                rows={6}
                inputMode="decimal"
                value={priceList}
                onChange={(e) => setPriceList(e.target.value.slice(0, 8000))}
                placeholder={"10,000\n430,000\n30,000"}
                className={inputCls}
              />
              <p className={`mt-1 text-xs ${countLines(priceList) !== countLines(nameList) && countLines(priceList) && countLines(nameList) ? "font-semibold text-red-600" : "text-ink/50"}`}>
                {countLines(priceList)} prices
                {countLines(priceList) !== countLines(nameList) && countLines(priceList) && countLines(nameList) ? " (not the same as the names)" : ""}
              </p>
            </div>
          </div>
          <button type="button" className={`${btnPrimary} mt-3`} disabled={!nameList.trim() && !priceList.trim()} onClick={fillFromTwoLists}>
            Fill invoice
          </button>
        </section>

        <section className={cardCls}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Items</h2>
            <span className="text-xs text-ink/50">Quantity is optional. A name and a price is enough.</span>
          </div>
          <ol className="space-y-3">
            {data.items.map((item, index) => {
              const auto = itemAmount({ ...item, amount: "" });
              return (
                <li key={item.id} className="rounded-xl border border-black/5 bg-[#fafbfa] p-3">
                  <div className="mb-2 flex items-center gap-2 text-xs text-ink/50">
                    <span className="font-semibold">#{index + 1}</span>
                    <span className="ml-auto flex gap-1">
                      <button
                        type="button"
                        aria-pressed={Boolean(item.bold) || data.boldAll}
                        disabled={data.boldAll}
                        title={data.boldAll ? "Every item is bold. Turn off Bold all items to choose one by one." : "Show this item in bold"}
                        className={`rounded px-2 py-1 font-bold ${item.bold || data.boldAll ? "bg-ink text-white" : "hover:bg-black/5"} disabled:opacity-60`}
                        onClick={() => toggleBold(item.id)}
                      >
                        B
                      </button>
                      <button type="button" aria-label="Move up" className="rounded px-2 py-1 hover:bg-black/5" onClick={() => moveItem(item.id, -1)} disabled={index === 0}>
                        ↑
                      </button>
                      <button type="button" aria-label="Move down" className="rounded px-2 py-1 hover:bg-black/5" onClick={() => moveItem(item.id, 1)} disabled={index === data.items.length - 1}>
                        ↓
                      </button>
                      <button type="button" className="rounded px-2 py-1 text-red-600 hover:bg-red-50" onClick={() => removeItem(item.id)}>
                        Remove
                      </button>
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,3fr)_minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1.4fr)]">
                    <input
                      aria-label={`Item ${index + 1}`}
                      value={item.description}
                      onChange={(e) => setItem(item.id, "description", e.target.value)}
                      placeholder="Item, task, material or equipment"
                      className={`${inputCls} col-span-2 sm:col-span-1`}
                    />
                    <input aria-label={`Quantity ${index + 1}`} inputMode="decimal" value={item.quantity} onChange={(e) => setItem(item.id, "quantity", e.target.value)} placeholder="Qty" className={inputCls} />
                    <input aria-label={`Price ${index + 1}`} inputMode="decimal" value={item.price} onChange={(e) => setItem(item.id, "price", e.target.value)} placeholder="Price" className={inputCls} />
                    <input
                      aria-label={`Amount ${index + 1}`}
                      inputMode="decimal"
                      value={item.amount}
                      onChange={(e) => setItem(item.id, "amount", e.target.value)}
                      placeholder={auto === null ? "Amount" : formatMoney(auto, data.currency)}
                      title="Worked out for you. Type here only to use a different amount."
                      className={`${inputCls} col-span-2 sm:col-span-1`}
                    />
                  </div>
                </li>
              );
            })}
          </ol>
          <button type="button" className={`${btnGhost} mt-3 w-full`} onClick={addItem}>
            + Add item
          </button>
        </section>

        <LookCard data={data} set={set} />

        <section className={`${cardCls} grid gap-4 sm:grid-cols-3`}>
          {(
            [
              ["subtotal", "Subtotal", totals.subtotal],
              ["total", "Total", totals.total],
              ["amountDue", "Amount due", totals.amountDue],
            ] as const
          ).map(([key, label, value]) => (
            <div key={key}>
              <label htmlFor={key} className={labelCls}>
                {label}
              </label>
              <input
                id={key}
                inputMode="decimal"
                value={data[key]}
                onChange={(e) => set(key, e.target.value)}
                placeholder={formatMoney(value, data.currency)}
                className={inputCls}
              />
              <p className="mt-1 text-xs text-ink/50">
                {data[key].trim() ? (
                  <button type="button" className="text-brand-700 hover:underline" onClick={() => set(key, "")}>
                    Use worked out figure
                  </button>
                ) : (
                  "Worked out for you. Type to change it."
                )}
              </p>
            </div>
          ))}
        </section>

        <details className={cardCls}>
          <summary className="cursor-pointer font-semibold">Company, bank and note details</summary>
          <p className="mt-1 text-sm text-ink/60">
            Change anything here for this invoice.{isAdmin ? " Save it as the default to use it on every new invoice." : ""}
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <TextField label="Company name" value={data.business.name} onChange={(v) => setBusiness("name", v)} />
            <TextField label="RC number line" value={data.business.rc} onChange={(v) => setBusiness("rc", v)} />
            <TextField label="Phone" value={data.business.phone} onChange={(v) => setBusiness("phone", v)} />
            <TextField label="Email" value={data.business.email} onChange={(v) => setBusiness("email", v)} />
            <TextArea label="Address (one line per row)" rows={4} value={data.business.address} onChange={(v) => setBusiness("address", v)} />
            <TextArea label="Tagline under the logo" rows={4} value={data.business.tagline} onChange={(v) => setBusiness("tagline", v)} />
            <TextArea label="Letterhead address (one line per row)" rows={4} value={data.business.letterheadAddress} onChange={(v) => setBusiness("letterheadAddress", v)} />
            <TextArea label="Letterhead phone numbers (one per row)" rows={4} value={data.business.letterheadPhones} onChange={(v) => setBusiness("letterheadPhones", v)} />
            <TextField label="Payment heading" value={data.payment.heading} onChange={(v) => setPayment("heading", v)} />
            <TextField label="Payment line" value={data.payment.intro} onChange={(v) => setPayment("intro", v)} />
            <TextField label="Account number" value={data.payment.accountNo} onChange={(v) => setPayment("accountNo", v)} inputMode="numeric" />
            <TextField label="Account name" value={data.payment.accountName} onChange={(v) => setPayment("accountName", v)} />
            <TextField label="Bank" value={data.payment.bank} onChange={(v) => setPayment("bank", v)} />
            <TextField label="Thank you line" value={data.payment.thanks} onChange={(v) => setPayment("thanks", v)} />
            <TextField label="Document title" value={data.title} onChange={(v) => set("title", v)} />
            <TextField label="Note heading" value={data.noteTitle} onChange={(v) => set("noteTitle", v)} />
            <div className="sm:col-span-2">
              <TextArea label="Note (disclaimer)" rows={6} value={data.note} onChange={(v) => set("note", v)} />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {isAdmin ? (
              <button type="button" className={btnPrimary} onClick={saveAsDefaults}>
                Save as default for new invoices
              </button>
            ) : null}
            <button type="button" className={btnGhost} onClick={() => applyDefaults(defaults)}>
              Use saved defaults
            </button>
            <button type="button" className={btnGhost} onClick={() => applyDefaults({ ...TEMPLATE_DEFAULTS, payment: { ...TEMPLATE_DEFAULTS.payment, accountNo: data.payment.accountNo } })}>
              Reset wording to the template
            </button>
          </div>
        </details>
      </div>

      {/* ---------- Preview and downloads ---------- */}
      <div className="lg:sticky lg:top-20 lg:self-start">
        <div className={`${cardCls} mb-3 flex flex-wrap items-center gap-2`}>
          <span className="mr-auto text-sm font-semibold">
            {pages.length} page{pages.length === 1 ? "" : "s"} · {formatMoney(totals.amountDue, data.currency)}
          </span>
          <button type="button" className={btnPrimary} disabled={busy !== null} onClick={() => download("pdf")}>
            {busy === "pdf" ? "Making…" : "PDF"}
          </button>
          <button type="button" className={btnGhost} disabled={busy !== null} onClick={() => download("png")}>
            {busy === "png" ? "Making…" : "PNG"}
          </button>
          <button type="button" className={btnGhost} disabled={busy !== null} onClick={() => download("jpeg")}>
            {busy === "jpeg" ? "Making…" : "JPEG"}
          </button>
          <button type="button" className={btnGhost} onClick={() => window.print()}>
            Print
          </button>
        </div>
        <Preview data={cleanedPreview(data)} />
      </div>

    </div>
    {/* Full size pages used only when printing. */}
    <PrintPages data={cleanedPreview(data)} />
    </>
  );
}

type Setter = <K extends keyof InvoiceData>(key: K, value: InvoiceData[K]) => void;

/** Text size, spacing, bold and colours. Every choice has a brand default and a way back to it. */
function LookCard({ data, set }: { data: InvoiceData; set: Setter }) {
  const theme = themeOf(data);
  const brand = defaultColors(data.style);
  const accentLabel = data.style === "letterhead" ? "Prices" : "Table header";
  const totalLabel = data.style === "standard" ? "Amount due figure" : "Total figure";
  const colours: { key: "textColor" | "accentColor" | "totalColor"; label: string; value: string; brand: string }[] = [
    { key: "textColor", label: "Item text", value: theme.text, brand: brand.text },
    { key: "accentColor", label: accentLabel, value: theme.accent, brand: brand.accent },
    { key: "totalColor", label: totalLabel, value: theme.total, brand: brand.total },
  ];
  const changedLook = data.textScale !== 1 || data.spacing !== 1 || data.boldAll;
  const changedColours = Boolean(data.textColor || data.accentColor || data.totalColor);
  return (
    <section className={`${cardCls} space-y-4`}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto font-semibold">Text and colours</h2>
        {changedLook ? (
          <button
            type="button"
            className="text-xs text-brand-700 hover:underline"
            onClick={() => {
              set("textScale", 1);
              set("spacing", 1);
              set("boldAll", false);
            }}
          >
            Reset size and spacing
          </button>
        ) : null}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="look-size" className={labelCls}>
            Text size
          </label>
          <select id="look-size" value={data.textScale} onChange={(e) => set("textScale", Number(e.target.value))} className={inputCls}>
            {TEXT_SIZES.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="look-spacing" className={labelCls}>
            Spacing between items
          </label>
          <select id="look-spacing" value={data.spacing} onChange={(e) => set("spacing", Number(e.target.value))} className={inputCls}>
            {SPACINGS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <label className="flex items-center gap-2 self-end rounded-xl border border-black/10 px-3 py-2.5 text-sm">
          <input type="checkbox" checked={data.boldAll} onChange={(e) => set("boldAll", e.target.checked)} className="h-4 w-4 accent-brand-600" />
          Bold all items
        </label>
      </div>
      <p className="text-xs text-ink/50">To bold just one item, press B on that item.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {colours.map((c) => (
          <div key={c.key} className="flex items-center gap-3 rounded-xl border border-black/10 px-3 py-2">
            <input
              id={`look-${c.key}`}
              type="color"
              value={c.value}
              onChange={(e) => set(c.key, e.target.value.toLowerCase() === c.brand.toLowerCase() ? "" : e.target.value)}
              className="h-9 w-11 cursor-pointer rounded border-0 bg-transparent p-0"
            />
            <label htmlFor={`look-${c.key}`} className="text-sm">
              {c.label}
              <span className="block text-xs text-ink/50">{data[c.key] ? "Your colour" : "Brand colour"}</span>
            </label>
          </div>
        ))}
      </div>
      {changedColours ? (
        <button
          type="button"
          className={`${btnGhost} w-full sm:w-auto`}
          onClick={() => {
            set("textColor", "");
            set("accentColor", "");
            set("totalColor", "");
          }}
        >
          Reset to brand colours
        </button>
      ) : null}
    </section>
  );
}

function countLines(text: string): number {
  return text.split("\n").filter((l) => l.trim() !== "").length;
}

function cleanedPreview(d: InvoiceData): InvoiceData {
  return { ...d, items: d.items.filter((it) => it.description.trim() || it.price.trim() || it.amount.trim()) };
}

function Preview({ data }: { data: InvoiceData }) {
  const pages = planFor(data);
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.6);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / ((595.28 * 96) / 72)));
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  const pageH = (841.89 * 96) / 72;
  return (
    <div ref={ref} className="max-h-[80vh] space-y-3 overflow-y-auto rounded-2xl bg-[#d9ddd9] p-2" aria-label="Invoice preview">
      {pages.map((page) => (
        <div key={page.index} className="overflow-hidden rounded shadow-lg" style={{ height: pageH * scale }}>
          <div style={{ transform: `scale(${scale})`, transformOrigin: "top left" }}>
            <InvoicePage data={data} page={page} pageCount={pages.length} />
          </div>
        </div>
      ))}
    </div>
  );
}

function PrintPages({ data }: { data: InvoiceData }) {
  const pages = planFor(data);
  return (
    <div className="invoice-print">
      {pages.map((page) => (
        <InvoicePage key={page.index} data={data} page={page} pageCount={pages.length} />
      ))}
    </div>
  );
}

function TextField(props: { label: string; value: string; onChange: (v: string) => void; inputMode?: "numeric" }) {
  const id = `d-${props.label.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <div>
      <label htmlFor={id} className={labelCls}>
        {props.label}
      </label>
      <input id={id} value={props.value} inputMode={props.inputMode} onChange={(e) => props.onChange(e.target.value)} className={inputCls} />
    </div>
  );
}

function TextArea(props: { label: string; value: string; rows: number; onChange: (v: string) => void }) {
  const id = `d-${props.label.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <div>
      <label htmlFor={id} className={labelCls}>
        {props.label}
      </label>
      <textarea id={id} rows={props.rows} value={props.value} onChange={(e) => props.onChange(e.target.value)} className={inputCls} />
    </div>
  );
}
