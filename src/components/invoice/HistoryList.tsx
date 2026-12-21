"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { deleteInvoiceAction } from "@/app/invoice/actions";
import { formatDate } from "@/lib/invoice/model";
import { ConfirmButton } from "./ConfirmButton";
import { cardCls, inputCls } from "./ui";

type Summary = {
  id: string;
  invoiceNo: string;
  customer: string;
  date: string;
  total: string;
  createdBy: string;
  updatedBy: string;
  updatedAt: number;
};

export function HistoryList({ invoices }: { invoices: Summary[] }) {
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return invoices;
    return invoices.filter((i) =>
      [i.invoiceNo, i.customer, i.date, formatDate(i.date), i.total, i.createdBy].some((v) => v.toLowerCase().includes(q)),
    );
  }, [invoices, query]);

  return (
    <div className="space-y-4">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search by number, customer, date or amount"
        aria-label="Search saved invoices"
        className={inputCls}
      />
      {shown.length === 0 ? (
        <p className={`${cardCls} text-sm text-ink/60`}>{invoices.length ? "No invoice matches that search." : "No saved invoices yet."}</p>
      ) : (
        <ul className="space-y-2">
          {shown.map((i) => (
            <li key={i.id} className={`${cardCls} flex flex-wrap items-center gap-x-4 gap-y-2`}>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {i.invoiceNo || "No number"} <span className="font-normal text-ink/60">· {i.customer || "No customer"}</span>
                </p>
                <p className="text-sm text-ink/55">
                  {formatDate(i.date) || "No date"} · saved by {i.updatedBy} ·{" "}
                  {new Date(i.updatedAt).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" })}
                </p>
              </div>
              <p className="font-semibold tabular-nums">{i.total}</p>
              <div className="flex items-center gap-2 text-sm">
                <Link href={`/invoice?id=${i.id}`} className="rounded-lg bg-brand-600 px-3 py-1.5 font-semibold text-white hover:bg-brand-700">
                  Open
                </Link>
                <Link href={`/invoice?from=${i.id}`} className="rounded-lg border border-black/10 px-3 py-1.5 font-semibold hover:bg-black/5">
                  Copy as new
                </Link>
                <form action={deleteInvoiceAction}>
                  <input type="hidden" name="id" value={i.id} />
                  <ConfirmButton
                    message={`Delete invoice ${i.invoiceNo || ""} for ${i.customer || "this customer"}? This can't be undone.`}
                    className="rounded-lg px-3 py-1.5 font-semibold text-red-600 hover:bg-red-50"
                  >
                    Delete
                  </ConfirmButton>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
