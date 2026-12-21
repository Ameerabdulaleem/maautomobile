import "server-only";
import { readJson, updateJson } from "./store";
import { type InvoiceDefaults, sanitizeDefaults, TEMPLATE_DEFAULTS } from "./model";

type SettingsFile = {
  defaults?: InvoiceDefaults;
  prefix?: string;
  lastNumber?: number;
};

const FILE = "settings.json";
export const DEFAULT_PREFIX = "MA-";

export async function loadSettings(): Promise<{ defaults: InvoiceDefaults; prefix: string; lastNumber: number }> {
  const { value } = await readJson<SettingsFile>(FILE);
  return {
    defaults: value?.defaults ? sanitizeDefaults(value.defaults) : TEMPLATE_DEFAULTS,
    prefix: typeof value?.prefix === "string" ? value.prefix : DEFAULT_PREFIX,
    lastNumber: typeof value?.lastNumber === "number" && value.lastNumber >= 0 ? value.lastNumber : 0,
  };
}

export function formatInvoiceNo(prefix: string, n: number): string {
  return `${prefix}${String(n).padStart(4, "0")}`;
}

export async function saveDefaults(defaults: unknown): Promise<void> {
  const clean = sanitizeDefaults(defaults);
  await updateJson<SettingsFile>(FILE, (current) => ({ ...(current ?? {}), defaults: clean }));
}

/**
 * Remembers the highest invoice number used, so the next invoice is offered the
 * number after it. Only numbers in the "MA-0001" style move the counter.
 */
export async function recordInvoiceNo(invoiceNo: string): Promise<void> {
  const match = /^(.*?)(\d{1,9})$/.exec(invoiceNo.trim());
  if (!match) return;
  const n = Number(match[2]);
  await updateJson<SettingsFile>(FILE, (current) => {
    const settings = current ?? {};
    const prefix = typeof settings.prefix === "string" ? settings.prefix : DEFAULT_PREFIX;
    if (match[1] !== prefix) return settings;
    const last = typeof settings.lastNumber === "number" ? settings.lastNumber : 0;
    return n > last ? { ...settings, lastNumber: n } : settings;
  });
}
