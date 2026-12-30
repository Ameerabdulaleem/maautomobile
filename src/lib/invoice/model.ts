/*
 * Invoice data shape, defaults and sums.
 * Shared by the browser form, the on screen preview and the PDF route, so the
 * numbers on screen and in the PDF are always worked out the same way.
 * Nothing here is secret: bank details are never hardcoded, they live in the
 * private settings store and are only sent to signed in users.
 */

export type Currency = { code: string; symbol: string; label: string };

export const CURRENCIES: readonly Currency[] = [
  { code: "NGN", symbol: "₦", label: "Nigerian naira (₦)" },
  { code: "USD", symbol: "$", label: "US dollar ($)" },
  { code: "GBP", symbol: "£", label: "British pound (£)" },
  { code: "EUR", symbol: "€", label: "Euro (€)" },
  { code: "CAD", symbol: "CA$", label: "Canadian dollar (CA$)" },
  { code: "GHS", symbol: "₵", label: "Ghanaian cedi (₵)" },
  { code: "ZAR", symbol: "R", label: "South African rand (R)" },
  { code: "KES", symbol: "KSh", label: "Kenyan shilling (KSh)" },
  { code: "XOF", symbol: "CFA", label: "West African CFA franc (CFA)" },
  { code: "AED", symbol: "AED", label: "UAE dirham (AED)" },
  { code: "CNY", symbol: "¥", label: "Chinese yuan (¥)" },
  { code: "INR", symbol: "₹", label: "Indian rupee (₹)" },
] as const;

export const DEFAULT_CURRENCY = "NGN";

export function currencyFor(code: string): Currency {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

export type InvoiceItem = {
  id: string;
  description: string;
  /** Optional. Left blank, the row amount is simply the price. */
  quantity: string;
  price: string;
  /** Optional manual amount. Blank means work it out from quantity and price. */
  amount: string;
  /** Simple list and letterhead: show this line in bold. */
  bold?: boolean;
};

export type BusinessDetails = {
  name: string;
  rc: string;
  phone: string;
  email: string;
  /** One address line per row, as on the template. */
  address: string;
  tagline: string;
  /** Shown in the dark box at the top of the letterhead, one line per row. */
  letterheadAddress: string;
  /** Shown in the dark box at the foot of the letterhead, one number per row. */
  letterheadPhones: string;
};

export type PaymentDetails = {
  heading: string;
  intro: string;
  accountNo: string;
  accountName: string;
  bank: string;
  thanks: string;
};

export type InvoiceStyle = "standard" | "simple" | "letterhead";

export const STYLES: readonly { id: InvoiceStyle; label: string }[] = [
  { id: "standard", label: "Standard (full template)" },
  { id: "simple", label: "Simple list with total" },
  { id: "letterhead", label: "Letterhead" },
];

export type InvoiceData = {
  /** Standard follows the paper template. Simple is a bulleted list with one big total. */
  style: InvoiceStyle;
  title: string;
  business: BusinessDetails;
  to: string;
  invoiceNo: string;
  /** ISO date (yyyy-mm-dd) from the date picker, or free text. */
  date: string;
  currency: string;
  items: InvoiceItem[];
  /** Manual overrides. Blank means worked out for you. */
  subtotal: string;
  total: string;
  amountDue: string;
  payment: PaymentDetails;
  noteTitle: string;
  note: string;
  /** Letterhead only: an optional heading line and free text above the items. */
  heading: string;
  body: string;
  /** Simple list and letterhead look: text size, line spacing and bold for every line. */
  textScale: number;
  spacing: number;
  boldAll: boolean;
  /** Optional colours ("#rrggbb"). Blank keeps the style's own brand colour. */
  textColor: string;
  accentColor: string;
  totalColor: string;
};

const HEX = /^#[0-9a-f]{6}$/i;
export function colorOr(value: string | undefined, fallback: string): string {
  return value && HEX.test(value) ? value : fallback;
}

export const TEXT_SIZES = [
  { value: 0.9, label: "Small" },
  { value: 1, label: "Normal" },
  { value: 1.15, label: "Large" },
  { value: 1.3, label: "Extra large" },
] as const;

export const SPACINGS = [
  { value: 1, label: "Normal" },
  { value: 1.25, label: "Roomy" },
  { value: 1.5, label: "Extra roomy" },
] as const;

export type ListLook = { scale: number; spacing: number; boldAll: boolean };

export function lookOf(d: Pick<InvoiceData, "textScale" | "spacing" | "boldAll">): ListLook {
  const scale = Number.isFinite(d.textScale) ? Math.min(1.5, Math.max(0.8, d.textScale)) : 1;
  const spacing = Number.isFinite(d.spacing) ? Math.min(2, Math.max(1, d.spacing)) : 1;
  return { scale, spacing, boldAll: Boolean(d.boldAll) };
}

/** Saved defaults for the parts of the invoice that rarely change. */
export type InvoiceDefaults = {
  style?: InvoiceStyle;
  title: string;
  business: BusinessDetails;
  payment: PaymentDetails;
  noteTitle: string;
  note: string;
  currency: string;
};

/*
 * Wording copied exactly from the MA Automobile invoice template, typos
 * included, so the output matches the paper version. Each line can be edited
 * on the invoice page and saved as the new default.
 */
export const TEMPLATE_DEFAULTS: InvoiceDefaults = {
  title: "Invoice",
  business: {
    name: "MUSLIM ALEEM AUTOMOMBILE LTD.",
    rc: "RC: 7394953",
    phone: "+2348030962484",
    email: "muslimaleemautomobile@gmail.com",
    address: "No. 6, Kez Udezue Street\nMabushi, After Artisian Palace,\nAbuja, FCT, 90110.\nNG.",
    tagline: "....Unparalleled customer satisfaction guaranteed & worry-free drive",
    letterheadAddress: "MABUSHI, AFTER ARTISIAN PALACE,\nNo. 6, Kez Udezue Street\nABUJA, FCT, 900108\nNG.",
    letterheadPhones: "+234 8030962484\n+234 9166054989",
  },
  payment: {
    heading: "PAYMENT INSTRUCTION:",
    intro: "please make all payment to:",
    // Never stored in the code. Typed once on the invoice page and saved privately.
    accountNo: "",
    accountName: "MUSLIM ABDULALEEM",
    bank: "GT-BANK",
    thanks: "Thank you for your business.",
  },
  noteTitle: "Note:",
  note:
    "The above is an invoice based on our inspection and does not cover any additional parts or labour which may be required after the work has been started. Ocassionally, worn or damaged parts are discovered which may not be evident on the first inspection. Because of this , the above prices are not guaranteed. Quotations on parts and labour are current and subject to changes. Customer will be required to pay upto 80% of the total amount before commencementof approved job order.\nFull payment is due upon completion of approved job order.",
  currency: DEFAULT_CURRENCY,
};

/** Rows the template shows on the first page, filled or empty. */
export const TEMPLATE_ROWS = 18;
/** Empty lines left after the last item on the standard invoice. */
export const EXTRA_EMPTY_ROWS = 2;

/** Limits that keep one invoice a sensible size. */
export const LIMITS = {
  items: 200,
  short: 120,
  line: 400,
  block: 4000,
} as const;

let idCounter = 0;
export function newItemId(): string {
  idCounter += 1;
  return `r${Date.now().toString(36)}${idCounter.toString(36)}`;
}

export function emptyItem(): InvoiceItem {
  return { id: newItemId(), description: "", quantity: "", price: "", amount: "", bold: false };
}

/**
 * Reads a typed money or quantity value. Accepts "230,000", "₦230000",
 * "230k", "1.5m", "N 25,000". Returns null for blank or unreadable text.
 */
export function parseNumber(raw: string): number | null {
  if (typeof raw !== "string") return null;
  let text = raw.trim().toLowerCase();
  if (!text) return null;
  text = text.replace(/^(ngn|usd|gbp|eur|n|₦|\$|£|€|₵|¥|₹)\s*/u, "");
  text = text.replace(/[,\s_]/g, "").replace(/(naira|ngn)$/u, "");
  let multiplier = 1;
  if (/k$/.test(text)) {
    multiplier = 1_000;
    text = text.slice(0, -1);
  } else if (/m$/.test(text)) {
    multiplier = 1_000_000;
    text = text.slice(0, -1);
  }
  if (!/^-?\d*\.?\d+$/.test(text)) return null;
  const value = Number(text) * multiplier;
  return Number.isFinite(value) ? Math.round(value * 100) / 100 : null;
}

export function itemAmount(item: InvoiceItem): number | null {
  const manual = parseNumber(item.amount);
  if (manual !== null) return manual;
  const price = parseNumber(item.price);
  if (price === null) return null;
  const qty = parseNumber(item.quantity);
  return qty === null ? price : Math.round(qty * price * 100) / 100;
}

export type InvoiceTotals = {
  subtotal: number;
  total: number;
  amountDue: number;
  subtotalIsManual: boolean;
  totalIsManual: boolean;
  amountDueIsManual: boolean;
};

export function computeTotals(data: Pick<InvoiceData, "items" | "subtotal" | "total" | "amountDue">): InvoiceTotals {
  const autoSubtotal = data.items.reduce((sum, item) => sum + (itemAmount(item) ?? 0), 0);
  const manualSubtotal = parseNumber(data.subtotal);
  const subtotal = manualSubtotal ?? Math.round(autoSubtotal * 100) / 100;
  const manualTotal = parseNumber(data.total);
  const total = manualTotal ?? subtotal;
  const manualDue = parseNumber(data.amountDue);
  const amountDue = manualDue ?? total;
  return {
    subtotal,
    total,
    amountDue,
    subtotalIsManual: manualSubtotal !== null,
    totalIsManual: manualTotal !== null,
    amountDueIsManual: manualDue !== null,
  };
}

export function formatMoney(value: number | null, currencyCode: string): string {
  if (value === null) return "";
  const { symbol } = currencyFor(currencyCode);
  const text = new Intl.NumberFormat("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
    Math.abs(value),
  );
  const spaced = /^[A-Z]/.test(symbol) ? `${symbol} ` : symbol;
  return `${value < 0 ? "-" : ""}${spaced}${text}`;
}

/** Money as on the simple list: "₦ 300,000", with kobo or cents only when there are some. */
/**
 * Subtotal, Total and Amount due on the standard invoice: whole amounts show
 * no ".00", and an amount with kobo or cents keeps both decimals.
 */
export function formatTotal(value: number | null, currencyCode: string): string {
  if (value === null) return "";
  const { symbol } = currencyFor(currencyCode);
  const whole = Number.isInteger(value);
  const text = new Intl.NumberFormat("en-NG", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(Math.abs(value));
  const spaced = /^[A-Z]/.test(symbol) ? `${symbol} ` : symbol;
  return `${value < 0 ? "-" : ""}${spaced}${text}`;
}

export function formatMoneyPlain(value: number | null, currencyCode: string): string {
  if (value === null) return "";
  const { symbol } = currencyFor(currencyCode);
  const whole = Number.isInteger(value);
  const text = new Intl.NumberFormat("en-NG", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(value));
  return `${value < 0 ? "-" : ""}${symbol} ${text}`;
}

/** Shows a typed price with the currency, or the raw text if it is not a number. */
export function formatPriceCell(raw: string, currencyCode: string): string {
  const value = parseNumber(raw);
  return value === null ? raw.trim() : formatMoney(value, currencyCode);
}

/**
 * The Price column on the standard invoice. It shows the unit price only when
 * the item has a quantity; otherwise the figure appears once, under Amount.
 */
export function priceCellFor(item: InvoiceItem, currencyCode: string): string {
  if (!item.quantity.trim()) return "";
  const value = parseNumber(item.price);
  return value === null ? item.price.trim() : formatTotal(value, currencyCode);
}

export function formatQuantity(raw: string): string {
  return raw.trim();
}

/** "2026-12-21" becomes "21/12/2026". Any other text is shown as typed. */
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** 1st, 2nd, 3rd, 4th ... 11th, 12th, 13th ... 21st, 22nd, 23rd ... 31st */
/**
 * Invoice numbers follow the invoice date: MA-00 then the day and month, so
 * 30 December is MA-003012. Later invoices on the same date add a serial:
 * MA-00301201, MA-00301202 and so on. Older numbers written with a slash count too.
 */
export const DATE_NUMBER = /^MA[-/]00(\d{2})(\d{2})(\d{2,3})?$/i;

export function dateInvoiceBase(dateIso: string): string | null {
  const match = /^\d{4}-(\d{2})-(\d{2})$/.exec(dateIso.trim());
  return match ? `MA-00${match[2]}${match[1]}` : null;
}

/** MA/003012 and MA-003012 count as the same number. */
export function sameInvoiceNo(a: string, b: string): boolean {
  return normalNo(a) === normalNo(b);
}
function normalNo(n: string): string {
  return n.trim().toUpperCase().replace(/^MA\//, "MA-");
}

/** The first number for this date that no saved invoice uses yet. */
export function nextInvoiceNo(dateIso: string, used: Iterable<string>): string {
  const base = dateInvoiceBase(dateIso) ?? dateInvoiceBase(todayIso()) ?? "MA-000101";
  const taken = new Set<string>();
  for (const n of used) taken.add(normalNo(n));
  if (!taken.has(base)) return base;
  for (let serial = 1; serial < 1000; serial += 1) {
    const candidate = `${base}${String(serial).padStart(2, "0")}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base}${Date.now().toString().slice(-4)}`;
}

export function ordinal(day: number): string {
  const tens = day % 100;
  if (tens >= 11 && tens <= 13) return `${day}th`;
  return `${day}${({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[day % 10] ?? "th"}`;
}

/** Writes a picked date the way people say it, for example "30th December 2026". */
export function formatDate(raw: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (!match) return raw.trim();
  const month = MONTHS[Number(match[2]) - 1];
  const day = Number(match[3]);
  return month && day >= 1 && day <= 31 ? `${ordinal(day)} ${month} ${match[1]}` : raw.trim();
}

export function todayIso(): string {
  // Lagos time, so the date is right for the workshop wherever the server runs.
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return parts;
}

/* ---------- Cleaning untrusted input (used by the server) ---------- */

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function cleanText(value: unknown, max: number, multiline = false): string {
  if (typeof value !== "string") return "";
  let text = value.replace(CONTROL_CHARS, "");
  if (!multiline) text = text.replace(/[\r\n]+/g, " ");
  else text = text.replace(/\r\n?/g, "\n");
  return text.slice(0, max);
}

function obj(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

export function sanitizeBusiness(value: unknown): BusinessDetails {
  const b = obj(value);
  return {
    name: cleanText(b.name, LIMITS.line),
    rc: cleanText(b.rc, LIMITS.short),
    phone: cleanText(b.phone, LIMITS.short),
    email: cleanText(b.email, LIMITS.short),
    address: cleanText(b.address, LIMITS.line * 2, true),
    tagline: cleanText(b.tagline, LIMITS.line),
    letterheadAddress:
      typeof b.letterheadAddress === "string"
        ? cleanText(b.letterheadAddress, LIMITS.line * 2, true)
        : TEMPLATE_DEFAULTS.business.letterheadAddress,
    letterheadPhones:
      typeof b.letterheadPhones === "string"
        ? cleanText(b.letterheadPhones, LIMITS.line, true)
        : TEMPLATE_DEFAULTS.business.letterheadPhones,
  };
}

export function sanitizePayment(value: unknown): PaymentDetails {
  const p = obj(value);
  return {
    heading: cleanText(p.heading, LIMITS.short),
    intro: cleanText(p.intro, LIMITS.line),
    accountNo: cleanText(p.accountNo, LIMITS.short),
    accountName: cleanText(p.accountName, LIMITS.short),
    bank: cleanText(p.bank, LIMITS.short),
    thanks: cleanText(p.thanks, LIMITS.line),
  };
}

export function sanitizeCurrency(value: unknown): string {
  return typeof value === "string" && CURRENCIES.some((c) => c.code === value) ? value : DEFAULT_CURRENCY;
}

export function sanitizeInvoice(value: unknown): InvoiceData {
  const d = obj(value);
  const rawItems = Array.isArray(d.items) ? d.items.slice(0, LIMITS.items) : [];
  const items: InvoiceItem[] = rawItems.map((raw, index) => {
    const i = obj(raw);
    return {
      id: `r${index}`,
      description: cleanText(i.description, LIMITS.line, true),
      quantity: cleanText(i.quantity, 30),
      price: cleanText(i.price, 40),
      amount: cleanText(i.amount, 40),
      bold: i.bold === true,
    };
  });
  return {
    style: d.style === "simple" || d.style === "letterhead" ? d.style : "standard",
    title: cleanText(d.title, 40),
    business: sanitizeBusiness(d.business),
    to: cleanText(d.to, LIMITS.line * 2, true),
    invoiceNo: cleanText(d.invoiceNo, 60),
    date: cleanText(d.date, 60),
    currency: sanitizeCurrency(d.currency),
    items,
    subtotal: cleanText(d.subtotal, 40),
    total: cleanText(d.total, 40),
    amountDue: cleanText(d.amountDue, 40),
    payment: sanitizePayment(d.payment),
    noteTitle: cleanText(d.noteTitle, 60),
    note: cleanText(d.note, LIMITS.block, true),
    heading: cleanText(d.heading, LIMITS.line),
    body: cleanText(d.body, 3000, true),
    textScale: lookOf({ textScale: Number(d.textScale), spacing: 1, boldAll: false }).scale,
    spacing: lookOf({ textScale: 1, spacing: Number(d.spacing), boldAll: false }).spacing,
    boldAll: d.boldAll === true,
    textColor: typeof d.textColor === "string" && HEX.test(d.textColor) ? d.textColor : "",
    accentColor: typeof d.accentColor === "string" && HEX.test(d.accentColor) ? d.accentColor : "",
    totalColor: typeof d.totalColor === "string" && HEX.test(d.totalColor) ? d.totalColor : "",
  };
}

export function sanitizeDefaults(value: unknown): InvoiceDefaults {
  const d = obj(value);
  return {
    style: d.style === "simple" || d.style === "letterhead" ? d.style : "standard",
    title: cleanText(d.title, 40) || TEMPLATE_DEFAULTS.title,
    business: sanitizeBusiness(d.business),
    payment: sanitizePayment(d.payment),
    noteTitle: cleanText(d.noteTitle, 60),
    note: cleanText(d.note, LIMITS.block, true),
    currency: sanitizeCurrency(d.currency),
  };
}

/** Safe file name for the download, from the invoice number. */
export function pdfFileName(invoiceNo: string): string {
  const safe = invoiceNo.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return `Invoice${safe ? `-${safe}` : ""}.pdf`;
}

/* ---------- Reading a pasted message without AI ---------- */

/**
 * Turns a pasted list such as
 *   • Back shocks 230,000
 *   • Labour 30,000
 *   • 2 x Oil filter @ 10,000
 * into invoice rows. Lines with no price at the end are kept with an empty price.
 */
export function parsePastedItems(text: string): InvoiceItem[] {
  const rows: InvoiceItem[] = [];
  const lines = text.replace(/\r\n?/g, "\n").split("\n").slice(0, LIMITS.items * 2);
  for (const rawLine of lines) {
    let line = rawLine.replace(CONTROL_CHARS, "").trim();
    if (!line) continue;
    // Drop bullets and list numbers: "•", "-", "*", "1.", "2)".
    line = line.replace(/^(?:[•●▪◦‣\-–—*·>]+|\d{1,3}[.)])\s*/u, "").trim();
    if (!line) continue;
    if (/^(sub\s*total|total|grand\s*total|amount\s*due|balance)\b/i.test(line)) continue;

    const price = /(?:[=:@\-–—]\s*)?(?:₦|N|NGN|\$|£|€)?\s*(\d[\d,]*(?:\.\d+)?\s*[kKmM]?)\s*(?:naira|ngn)?\s*$/u.exec(line);
    let description = line;
    let priceText = "";
    if (price && price.index > 0) {
      priceText = price[1].replace(/\s+/g, "");
      description = line.slice(0, price.index).trim();
    }

    let quantity = "";
    const lead = /^(\d+(?:\.\d+)?)\s*(?:x|×|pcs?|pieces?|units?)\s+(.+)$/iu.exec(description);
    const trail = /^(.+?)\s*(?:x|×)\s*(\d+(?:\.\d+)?)$/iu.exec(description);
    if (lead) {
      quantity = lead[1];
      description = lead[2];
    } else if (trail) {
      description = trail[1];
      quantity = trail[2];
    }
    description = description.replace(/[\s:=@\-–—]+$/u, "").trim();
    if (!description && !priceText) continue;

    rows.push({
      id: newItemId(),
      description: description.slice(0, LIMITS.line),
      quantity,
      price: priceText ? String(parseNumber(priceText) ?? priceText) : "",
      amount: "",
    });
    if (rows.length >= LIMITS.items) break;
  }
  return rows;
}

/* ---------- Page layout (shared by the PDF and the on screen preview) ---------- */

/** All sizes are in PDF points (1/72 inch) on an A4 page, measured from the template. */
export const G = {
  pageW: 595.28,
  pageH: 841.89,
  logo: { left: 21, top: 39, width: 243.6, height: 65.7 },
  tagline: { left: 27.4, top: 116.5, size: 7.6 },
  title: { right: 43, top: 17, size: 30 },
  company: { right: 30.8, top: 55.5, line: 11.55, size: 8.6 },
  rule: { left: 22.4, right: 18, top: 160.8, height: 2 },
  label: { size: 8.6 },
  to: { left: 49.8, top: 176.5, valueLeft: 70, valueWidth: 300, line: 11, nameSize: 12.5, nameLift: 3.2 },
  meta: { left: 409.5, valueLeft: 470, top1: 176.5, top2: 199.3 },
  table: { left: 16.9, width: 549.7, top: 230.9, headerH: 22.8, row: 20, extraLine: 10.5 },
  cols: { item: [16.9, 287.1], qty: [287.1, 371.5], price: [371.5, 472.9], amount: [472.9, 566.6] },
  /** Amount figures start here, lined up on the left of their column. */
  amountLeft: 484,
  /** Subtotal, Total and Amount due figures start just after their labels. */
  totalsLeft: 412,
  itemPad: 20,
  continuationTop: 36,
  rowsLimitWithFooter: 614,
  rowsLimitNoFooter: 806,
  footerHeight: 228,
  simple: {
    headerBg: "#119a2b",
    headerText: "#ffffff",
    headerSize: 7.6,
    row: 25.5,
    extraLine: 13,
    size: 10.8,
    bulletLeft: 52,
    valueLeft: 432,
    footerH: 78,
    totalSize: 21,
    totalGreen: "#2e9e44",
    totalRed: "#a8291c",
  },
  /** Letterhead positions, measured from the owner's letterhead file. */
  lh: {
    k: 595.28 / 597.7756,
    address: { right: 575.4, tops: [20.9, 33.1, 45.4, 57.6, 69.9], size: 8, spacing: 1.1 },
    rc: { left: 230.25, right: 292.5, top: 137.6, size: 8.5 },
    logo: { left: 168.1, top: 84.1, width: 173.2, height: 48.4 },
    tel: { center: 117.2, tops: [790.7, 802.4, 814.1], size: 10 },
    email: { left: 370.9, top: 825.4, size: 9.7 },
    contentTop: 174,
    headingGap: 26,
    bodyLine: 14.5,
    row: 16.4,
    extraLine: 13,
    itemLeft: 84,
    priceLeft: 367,
    size: 10.6,
    limitWithTotal: 688,
    limitNoTotal: 736,
    green: "#13a24b",
    red: "#e8232a",
    totalSize: 19,
  },
  colors: {
    green: "#00e600",
    header: "#4c4c4c",
    stripe: "#f2f2f2",
    red: "#ee1d23",
    totalGreen: "#1fcf1f",
    dueBox: "#e5e5e5",
    link: "#1f3ff5",
    dueGreen: "#13a03a",
    ink: "#111111",
  },
} as const;

/** Rough line count for an item description, so long text gets a taller row. */
export function descriptionLines(text: string, style: InvoiceStyle = "standard", scale = 1): number {
  const perLine = Math.floor((style === "simple" ? 42 : style === "letterhead" ? 44 : 50) / scale);
  let lines = 0;
  for (const part of (text || " ").split("\n")) {
    lines += Math.max(1, Math.ceil(part.length / perLine));
  }
  return Math.min(lines, 6);
}

/** Height of one list row before extra lines, for the chosen text size and spacing. */
export function baseRow(style: InvoiceStyle, look: ListLook = { scale: 1, spacing: 1, boldAll: false }): number {
  const row = style === "simple" ? G.simple.row : style === "letterhead" ? G.lh.row : G.table.row;
  return row * look.scale * look.spacing;
}

export function rowHeight(
  item: InvoiceItem | null,
  style: InvoiceStyle = "standard",
  look: ListLook = { scale: 1, spacing: 1, boldAll: false },
): number {
  const base = baseRow(style, look);
  const extra = (style === "simple" ? G.simple.extraLine : style === "letterhead" ? G.lh.extraLine : G.table.extraLine) * look.scale;
  if (!item) return base;
  return base + (descriptionLines(item.description, style, look.scale) - 1) * extra;
}

export type PageRow = { item: InvoiceItem | null; top: number; height: number; stripe: boolean };
export type PagePlan = { index: number; first: boolean; last: boolean; tableTop: number; rows: PageRow[]; rowsEnd: number };

/**
 * Splits the items into A4 pages. Up to about 18 short items fit on one page,
 * laid out exactly like the template. Longer lists carry on to more pages with
 * the table header repeated, and the totals, payment details and note always
 * sit at the bottom of the last page.
 */
/** Where the letterhead items start on page one, after the heading and any free text. */
export function letterheadItemsTop(heading: string, body: string): number {
  let y = G.lh.contentTop;
  if (heading.trim()) y += G.lh.headingGap;
  if (body.trim()) {
    let lines = 0;
    for (const part of body.split("\n")) lines += Math.max(1, Math.ceil(part.length / 92));
    y += lines * G.lh.bodyLine + 10;
  }
  return y;
}

export function planPages(
  items: InvoiceItem[],
  style: InvoiceStyle = "standard",
  firstTop: number = G.lh.contentTop,
  look: ListLook = { scale: 1, spacing: 1, boldAll: false },
): PagePlan[] {
  const simple = style === "simple" || style === "letterhead";
  const lh = style === "letterhead";
  const totalRoom = (G.simple.totalSize * (look.scale - 1)) * 1.2;
  const limitWithFooter = lh
    ? G.lh.limitWithTotal - totalRoom
    : simple
      ? G.pageH - 40 - G.simple.footerH - totalRoom
      : G.rowsLimitWithFooter;
  const limitNoFooter = lh ? G.lh.limitNoTotal : G.rowsLimitNoFooter;
  const rh = (item: InvoiceItem | null) => rowHeight(item, style, look);
  const pages: PagePlan[] = [];
  let i = 0;
  let stripeIndex = 0;
  for (let p = 0; p < 50; p += 1) {
    const first = p === 0;
    const tableTop = lh ? (first ? firstTop : G.lh.contentTop) : first ? G.table.top : G.continuationTop;
    const rowsTop = lh ? tableTop : tableTop + G.table.headerH;
    // Do the remaining items fit above the footer on this page?
    let need = 0;
    for (let j = i; j < items.length; j += 1) need += rh(items[j]);
    const fitsWithFooter = rowsTop + need <= limitWithFooter + 0.01;
    const rows: PageRow[] = [];
    let y = rowsTop;
    if (fitsWithFooter) {
      for (; i < items.length; i += 1) {
        const h = rh(items[i]);
        rows.push({ item: items[i], top: y, height: h, stripe: stripeIndex++ % 2 === 1 });
        y += h;
      }
      if (simple) {
        pages.push({ index: p, first, last: true, tableTop, rows, rowsEnd: y });
        break;
      }
      // A couple of empty striped lines after the items, like the paper template,
      // then the totals and note straight after, so a short list makes a short invoice.
      const filler = rh(null);
      for (let n = 0; n < EXTRA_EMPTY_ROWS && y + filler <= G.rowsLimitWithFooter + 0.01; n += 1) {
        rows.push({ item: null, top: y, height: filler, stripe: stripeIndex++ % 2 === 1 });
        y += filler;
      }
      pages.push({ index: p, first, last: true, tableTop, rows, rowsEnd: y });
      break;
    }
    // Fill this page, keeping a few items back so the last page never holds the total alone.
    const keepBack = Math.min(3, items.length - i - 1);
    while (i < items.length - keepBack) {
      const h = rh(items[i]);
      if (y + h > limitNoFooter && rows.length > 0) break;
      rows.push({ item: items[i], top: y, height: h, stripe: stripeIndex++ % 2 === 1 });
      y += h;
      i += 1;
    }
    pages.push({ index: p, first, last: false, tableTop, rows, rowsEnd: y });
  }
  return pages;
}

/* ---------- Two pasted lists: names and prices ---------- */

const LIST_MARK = /^(?:[•●▪◦‣\-–—*·>]+\s*|\(?\d{1,3}[.):]\s*)/u;

/** One clean entry per non empty line, with bullets and list numbers ("1.", "2)", "•") removed. */
export function splitPastedList(text: string): string[] {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(CONTROL_CHARS, "").trim())
    .filter((line) => line !== "")
    .map((line) => line.replace(LIST_MARK, "").trim())
    .filter((line) => line !== "")
    .slice(0, LIMITS.items);
}

export type PairResult = { items: InvoiceItem[]; names: number; prices: number; unreadPrices: number };
/* A name with its own price counts as priced when the two lists are compared. */

/** Pairs a list of item names with a list of prices, line by line. */
export function pairNameAndPriceLists(namesText: string, pricesText: string): PairResult {
  const names = splitPastedList(namesText);
  const prices = splitPastedList(pricesText);
  let unreadPrices = 0;
  const count = Math.max(names.length, prices.length);
  const items: InvoiceItem[] = [];
  for (let i = 0; i < count; i += 1) {
    const rawPrice = prices[i] ?? "";
    const rawName = names[i] ?? "";
    // A name line that already ends in a price ("Oil filter 10,000") fills both, when no price was pasted for it.
    if (!rawPrice && rawName) {
      const [single] = parsePastedItems(rawName);
      if (single) {
        items.push(single);
        continue;
      }
    }
    const value = rawPrice ? parseNumber(rawPrice) : null;
    if (rawPrice && value === null) unreadPrices += 1;
    items.push({
      id: newItemId(),
      description: rawName.slice(0, LIMITS.line),
      quantity: "",
      price: value !== null ? String(value) : rawPrice.slice(0, 40),
      amount: "",
    });
  }
  return { items, names: names.length, prices: prices.length, unreadPrices };
}

/** Pages for an invoice, using its style and look. */
export function planFor(d: InvoiceData): PagePlan[] {
  return planPages(d.items, d.style, letterheadItemsTop(d.heading, d.body), autoLook(d));
}

/** The brand colours each style uses when no colour is chosen. */
export function defaultColors(style: InvoiceStyle): { text: string; accent: string; total: string } {
  if (style === "simple") return { text: "#1b1b1b", accent: G.simple.headerBg, total: G.simple.totalRed };
  if (style === "letterhead") return { text: "#111111", accent: G.lh.green, total: G.lh.green };
  return { text: G.colors.ink, accent: G.colors.header, total: G.colors.dueGreen };
}

export type Theme = ListLook & { text: string; accent: string; total: string };

/** Size, spacing, bold and colours in one place, with brand colours where none is chosen. */
export function themeOf(d: InvoiceData): Theme {
  const def = defaultColors(d.style);
  return {
    ...autoLook(d),
    text: colorOr(d.textColor, def.text),
    accent: colorOr(d.accentColor, def.accent),
    total: colorOr(d.totalColor, def.total),
  };
}

/** Font weight for an item line: the style's normal weight, or bold when asked. */
export function itemWeight(item: InvoiceItem, style: InvoiceStyle, boldAll: boolean): number {
  if (boldAll || item.bold) return 700;
  // Standard and letterhead lines are a little bold so they read clearly.
  return style === "simple" ? 400 : 600;
}

/** Largest text the standard invoice grows to when the list is short. */
const STANDARD_CAP_SCALE = 1.45;

/**
 * The look actually used. On the standard invoice a short list gets larger
 * text, using the room the empty lines used to take, as long as everything
 * still fits on one page. Long lists keep the normal size and flow on to more
 * pages. The chosen text size and spacing still apply on top.
 */
export function autoLook(d: InvoiceData): ListLook {
  const look = lookOf(d);
  if (d.style !== "standard") return look;
  const items = d.items;
  const fitsOnePage = (scale: number) => {
    const trial = { ...look, scale };
    let need = 0;
    for (const item of items) need += rowHeight(item, "standard", trial);
    need += EXTRA_EMPTY_ROWS * rowHeight(null, "standard", trial);
    return G.table.top + G.table.headerH + need <= G.rowsLimitWithFooter + 0.01;
  };
  // Grow by up to 35% on top of the chosen size, never past the widest the columns allow.
  const cap = Math.max(look.scale, STANDARD_CAP_SCALE);
  for (let f = 1.35; f > 1.001; f -= 0.05) {
    const scale = Math.round(Math.min(look.scale * f, cap) * 100) / 100;
    if (scale > look.scale && fitsOnePage(scale)) return { ...look, scale };
  }
  return look;
}
