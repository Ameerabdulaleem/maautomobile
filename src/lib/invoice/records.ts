import "server-only";
import { randomUUID } from "node:crypto";
import { del } from "@vercel/blob";
import { computeTotals, DATE_NUMBER, formatMoney, type InvoiceData, nextInvoiceNo, sanitizeInvoice } from "./model";
import { readJson, updateJson } from "./store";

/*
 * Saved invoices. Each invoice is its own private file, and a small index keeps
 * the list for the history page (number, customer, date, total, who saved it).
 */

export type InvoiceSummary = {
  id: string;
  invoiceNo: string;
  customer: string;
  date: string;
  total: string;
  createdBy: string;
  updatedBy: string;
  createdAt: number;
  updatedAt: number;
};

type IndexFile = { invoices: InvoiceSummary[] };
type RecordFile = { id: string; data: InvoiceData; summary: InvoiceSummary };

const INDEX = "invoices/index.json";
const recordName = (id: string) => `invoices/${id}.json`;
const ID_PATTERN = /^[0-9a-f-]{36}$/;

export function validId(id: unknown): id is string {
  return typeof id === "string" && ID_PATTERN.test(id);
}

export async function listInvoices(): Promise<InvoiceSummary[]> {
  const { value } = await readJson<IndexFile>(INDEX);
  const list = Array.isArray(value?.invoices) ? value.invoices : [];
  return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function loadInvoice(id: string): Promise<InvoiceData | null> {
  if (!validId(id)) return null;
  const { value } = await readJson<RecordFile>(recordName(id));
  return value?.data ? sanitizeInvoice(value.data) : null;
}

/** Invoice numbers already used by saved invoices, other than the one given. */
export async function usedInvoiceNumbers(exceptId: string | null = null): Promise<string[]> {
  const { value } = await readJson<IndexFile>(INDEX);
  return (value?.invoices ?? []).filter((s) => s.id !== exceptId).map((s) => s.invoiceNo);
}

/**
 * Creates a new record (no id) or updates an existing one. A new invoice whose
 * date based number another saved invoice already has gets the next free one.
 * Returns the id and the number it was saved under.
 */
export async function saveInvoice(id: string | null, raw: unknown, username: string): Promise<{ id: string; invoiceNo: string }> {
  const data = sanitizeInvoice(raw);
  const isNew = !(id && validId(id));
  const recordId = id && validId(id) ? id : randomUUID();
  if (isNew && DATE_NUMBER.test(data.invoiceNo)) {
    const used = await usedInvoiceNumbers();
    if (used.some((n) => n.trim().toUpperCase() === data.invoiceNo.trim().toUpperCase())) {
      data.invoiceNo = nextInvoiceNo(data.date, used);
    }
  }
  const now = Date.now();
  const totals = computeTotals(data);
  let createdAt = now;
  let createdBy = username;

  await updateJson<RecordFile>(recordName(recordId), (current) => {
    if (current?.summary) {
      createdAt = current.summary.createdAt;
      createdBy = current.summary.createdBy;
    }
    const summary: InvoiceSummary = {
      id: recordId,
      invoiceNo: data.invoiceNo,
      customer: data.to.split("\n")[0]?.trim().slice(0, 120) ?? "",
      date: data.date,
      total: formatMoney(totals.amountDue, data.currency),
      createdBy,
      updatedBy: username,
      createdAt,
      updatedAt: now,
    };
    return { id: recordId, data, summary };
  });

  await updateJson<IndexFile>(INDEX, (current) => {
    const list = (current?.invoices ?? []).filter((s) => s.id !== recordId);
    list.push({
      id: recordId,
      invoiceNo: data.invoiceNo,
      customer: data.to.split("\n")[0]?.trim().slice(0, 120) ?? "",
      date: data.date,
      total: formatMoney(totals.amountDue, data.currency),
      createdBy,
      updatedBy: username,
      createdAt,
      updatedAt: now,
    });
    return { invoices: list.slice(-5000) };
  });
  return { id: recordId, invoiceNo: data.invoiceNo };
}

export async function deleteInvoice(id: string): Promise<void> {
  if (!validId(id)) return;
  await updateJson<IndexFile>(INDEX, (current) => ({ invoices: (current?.invoices ?? []).filter((s) => s.id !== id) }));
  await del(`invoice-admin/${recordName(id)}`).catch(() => undefined);
}
