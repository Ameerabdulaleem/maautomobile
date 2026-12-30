import "server-only";
import path from "node:path";
import { readFileSync } from "node:fs";
import { Document, Font, Image, Link, Page, renderToBuffer, Text, View } from "@react-pdf/renderer";
import {
  computeTotals,
  currencyFor,
  formatDate,
  formatTotal,
  formatMoneyPlain,
  priceCellFor,
  formatQuantity,
  baseRow,
  G,
  itemAmount,
  itemWeight,
  type InvoiceData,
  type PagePlan,
  planFor,
  type Theme,
  themeOf,
} from "./model";

/*
 * Builds the invoice PDF on the server with real (vector) text, so it stays
 * sharp at any zoom. The layout numbers are shared with the on screen preview.
 */

const ASSETS = path.join(process.cwd(), "src", "invoice-assets");
let fontsReady = false;
function registerFonts() {
  if (fontsReady) return;
  Font.register({
    family: "Montserrat",
    fonts: [
      { src: path.join(ASSETS, "fonts", "Montserrat-400.ttf"), fontWeight: 400 },
      { src: path.join(ASSETS, "fonts", "Montserrat-500.ttf"), fontWeight: 500 },
      { src: path.join(ASSETS, "fonts", "Montserrat-600.ttf"), fontWeight: 600 },
      { src: path.join(ASSETS, "fonts", "Montserrat-700.ttf"), fontWeight: 700 },
    ],
  });
  // A plain sans font that travels inside the file, so pictures made from the PDF show the heading too.
  Font.register({
    family: "Sans",
    fonts: [
      { src: path.join(ASSETS, "fonts", "LiberationSans-400.ttf"), fontWeight: 400 },
      { src: path.join(ASSETS, "fonts", "LiberationSans-700.ttf"), fontWeight: 700 },
    ],
  });
  Font.register({ family: "Oswald", src: path.join(ASSETS, "fonts", "Oswald-700.ttf"), fontWeight: 700 });
  // Keep words whole; never split them with hyphens.
  Font.registerHyphenationCallback((word) => [word]);
  fontsReady = true;
}

let letterheadData: Buffer | null = null;
function letterheadBg(): Buffer {
  if (!letterheadData) letterheadData = readFileSync(path.join(ASSETS, "letterhead-bg.png"));
  return letterheadData;
}

let logoData: Buffer | null = null;
function logo(): Buffer {
  if (!logoData) logoData = readFileSync(path.join(ASSETS, "invoice-logo.png"));
  return logoData;
}

const C = G.colors;
/** The Amount due figure, set larger than Subtotal and Total. */
const DUE_SIZE = 12.5;
/** Account number, account name and bank lines. */
const BANK_SIZE = 10.4;
const abs = (style: Record<string, unknown>) => ({ position: "absolute" as const, ...style });

function lines(text: string): string[] {
  return text.split("\n");
}

function Header({ data }: { data: InvoiceData }) {
  const b = data.business;
  const companyLines: { text: string; link?: string }[] = [
    { text: b.name },
    { text: b.rc },
    { text: b.phone },
    { text: b.email, link: b.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email) ? `mailto:${b.email}` : undefined },
    ...lines(b.address).map((t) => ({ text: t })),
  ].filter((l) => l.text.trim() !== "");
  return (
    <>
      {/* eslint-disable-next-line jsx-a11y/alt-text */}
      <Image src={logo()} style={abs({ left: G.logo.left, top: G.logo.top, width: G.logo.width, height: G.logo.height })} />
      <Text style={abs({ left: G.tagline.left, top: G.tagline.top, fontFamily: "Montserrat", fontWeight: 600, fontSize: G.tagline.size, color: C.ink })}>
        {b.tagline}
      </Text>
      <Text
        style={abs({ right: G.title.right, top: G.title.top, fontFamily: "Sans", fontSize: G.title.size, color: C.ink })}
      >
        {data.title}
      </Text>
      <View style={abs({ right: G.company.right, top: G.company.top, width: 300 })}>
        {companyLines.map((l, i) =>
          l.link ? (
            <Link
              key={i}
              src={l.link}
              style={{
                fontFamily: "Sans", fontWeight: 700,
                fontSize: G.company.size,
                lineHeight: 1,
                height: G.company.line,
                textAlign: "right",
                color: C.link,
                textDecoration: "underline",
              }}
            >
              {l.text}
            </Link>
          ) : (
            <Text
              key={i}
              style={{ fontFamily: "Sans", fontWeight: 700, fontSize: G.company.size, height: G.company.line, textAlign: "right", color: C.ink }}
            >
              {l.text}
            </Text>
          ),
        )}
      </View>
      <View
        style={abs({ left: G.rule.left, right: G.rule.right, top: G.rule.top, height: G.rule.height, backgroundColor: C.green })}
      />
      <Text style={abs({ left: G.to.left, top: G.to.top, fontFamily: "Montserrat", fontWeight: 600, fontSize: G.label.size })}>TO:</Text>
      {/* The customer's name (first line) is big and bold; any other lines stay normal. */}
      <View style={abs({ left: G.to.valueLeft, top: G.to.top - G.to.nameLift, width: G.to.valueWidth })}>
        {lines(data.to).map((l, i) => (
          <Text
            key={i}
            style={
              i === 0
                ? { fontFamily: "Montserrat", fontWeight: 700, fontSize: G.to.nameSize, lineHeight: 1.2 }
                : { fontFamily: "Montserrat", fontWeight: 500, fontSize: G.label.size, lineHeight: 1.25 }
            }
          >
            {l}
          </Text>
        ))}
      </View>
      {/* Each value sits just after its own label. */}
      <Text style={abs({ left: G.meta.left, top: G.meta.top1, fontFamily: "Montserrat", fontSize: G.label.size })}>
        <Text style={{ fontWeight: 600 }}>Invoice No:</Text>
        <Text style={{ fontWeight: 500 }}>{`  ${data.invoiceNo}`}</Text>
      </Text>
      <Text style={abs({ left: G.meta.left, top: G.meta.top2, fontFamily: "Montserrat", fontSize: G.label.size })}>
        <Text style={{ fontWeight: 600 }}>Date:</Text>
        <Text style={{ fontWeight: 500 }}>{`  ${formatDate(data.date)}`}</Text>
      </Text>
    </>
  );
}

function colBox(col: readonly [number, number]) {
  return { left: col[0], width: col[1] - col[0] };
}

function TableHeader({ top, accent }: { top: number; accent: string }) {
  const cell = { fontFamily: "Montserrat", fontWeight: 500, fontSize: G.label.size, color: "#ffffff" };
  const y = top + (G.table.headerH - G.label.size * 1.2) / 2;
  return (
    <>
      <View style={abs({ left: G.table.left, top, width: G.table.width, height: G.table.headerH, backgroundColor: accent })} />
      <Text style={abs({ ...cell, left: G.cols.item[0] + G.itemPad, top: y })}>Item</Text>
      <Text style={abs({ ...cell, ...colBox(G.cols.qty), top: y, textAlign: "center" })}>Quantity</Text>
      <Text style={abs({ ...cell, ...colBox(G.cols.price), top: y, textAlign: "center" })}>Price</Text>
      <Text style={abs({ ...cell, left: G.amountLeft, top: y })}>Amount</Text>
    </>
  );
}

function Footer({ data, top, theme }: { data: InvoiceData; top: number; theme: Theme }) {
  const t = computeTotals(data);
  const pay = data.payment;
  const payLine = { fontFamily: "Montserrat", fontSize: 9.2, letterSpacing: 0.35, color: C.ink };
  const payLines = [
    pay.intro,
    pay.accountNo ? `ACCT NO : ${pay.accountNo}` : "ACCT NO : ",
    pay.accountName ? `ACCT NAME : ${pay.accountName}` : "",
    pay.bank ? `BANK : ${pay.bank}` : "",
  ];
  // Account number, account name and bank stand out: bolder and a little bigger.
  const bankLine = { ...payLine, fontWeight: 700, fontSize: BANK_SIZE, letterSpacing: 0.2 };
  const valueStyle = { fontFamily: "Montserrat", fontWeight: 600, fontSize: 9 };
  return (
    <>
      <Text style={abs({ left: 21.1, top: top + 38.5, fontFamily: "Oswald", fontWeight: 700, fontSize: 15.5, color: C.red })}>
        {pay.heading}
      </Text>
      {payLines.map((l, i) =>
        l ? (
          <Text key={i} style={abs({ ...(i === 0 ? payLine : bankLine), left: 21.1, top: top + 58 + i * 14.6, width: 310 })}>
            {l}
          </Text>
        ) : null,
      )}
      <Text style={abs({ ...payLine, left: 21.1, top: top + 124 })}>{pay.thanks}</Text>

      <Text style={abs({ right: G.pageW - 401.9, top: top + 46, fontFamily: "Montserrat", fontWeight: 600, fontSize: 9 })}>
        Subtotal:
      </Text>
      <Text style={abs({ ...valueStyle, left: G.totalsLeft, top: top + 46 })}>{formatTotal(t.subtotal, data.currency)}</Text>
      <Text
        style={abs({ right: G.pageW - 401.9, top: top + 70.5, fontFamily: "Montserrat", fontWeight: 600, fontSize: 9, color: C.totalGreen })}
      >
        Total:
      </Text>
      <Text style={abs({ ...valueStyle, left: G.totalsLeft, top: top + 70.5 })}>{formatTotal(t.total, data.currency)}</Text>
      <View style={abs({ left: 341.1, top: top + 92.3, width: 206, height: 1.8, backgroundColor: theme.accent })} />
      <View
        style={abs({
          left: 339.4,
          top: top + 99.5,
          width: 212.8,
          height: 26.2,
          backgroundColor: C.dueBox,
          borderBottomWidth: 0.8,
          borderRightWidth: 0.8,
          borderColor: "#c9c9c9",
        })}
      />
      <Text style={abs({ left: 344, top: top + 108, fontFamily: "Montserrat", fontWeight: 600, fontSize: 9, color: C.red })}>
        Amount due:
      </Text>
      <Text
        style={abs({ ...valueStyle, left: G.totalsLeft, top: top + 99.5 + (26.2 - DUE_SIZE * 1.2) / 2, fontWeight: 700, fontSize: DUE_SIZE, color: theme.total })}
      >
        {formatTotal(t.amountDue, data.currency)}
      </Text>

      <Text style={abs({ left: 11.4, top: top + 139.5, fontFamily: "Montserrat", fontWeight: 600, fontSize: 9.2 })}>
        {data.noteTitle}
      </Text>
      <View style={abs({ left: 11.4, top: top + 152.5, width: 576 })}>
        {lines(data.note).map((l, i) => (
          <Text key={i} style={{ fontFamily: "Montserrat", fontSize: 9.2, lineHeight: 1.47, color: C.ink }}>
            {l}
          </Text>
        ))}
      </View>
    </>
  );
}

const S = G.simple;

function SimpleTableHeader({ top, accent }: { top: number; accent: string }) {
  const cell = { fontFamily: "Montserrat", fontWeight: 600, fontSize: S.headerSize, color: S.headerText };
  const y = top + (G.table.headerH - S.headerSize * 1.2) / 2;
  return (
    <>
      <View style={abs({ left: G.table.left, top, width: G.table.width, height: G.table.headerH, backgroundColor: accent })} />
      <Text style={abs({ ...cell, left: G.table.left + 15, top: y })}>Item</Text>
      <Text style={abs({ ...cell, ...colBox(G.cols.qty), top: y, textAlign: "center" })}>Quantity</Text>
      <Text style={abs({ ...cell, ...colBox(G.cols.price), top: y, textAlign: "center" })}>Price</Text>
      <Text style={abs({ ...cell, ...colBox(G.cols.amount), top: y, textAlign: "center" })}>Amount</Text>
    </>
  );
}

function SimpleRows({ data, page, theme }: { data: InvoiceData; page: PagePlan; theme: Theme }) {
  const size = S.size * theme.scale;
  const dot = 3.8 * theme.scale;
  const rowH = baseRow("simple", theme);
  return (
    <>
      {page.rows.map((row, r) => {
        if (!row.item) return null;
        const text = { fontFamily: "Montserrat", fontSize: size, color: theme.text, fontWeight: itemWeight(row.item, "simple", theme.boldAll) };
        const top = row.top + (rowH - size * 1.25) / 2;
        return (
          <View key={r}>
            <View style={abs({ left: S.bulletLeft, top: top + size * 0.62 - dot / 2, width: dot, height: dot, borderRadius: dot / 2, backgroundColor: theme.text })} />
            <Text style={abs({ ...text, left: S.bulletLeft + 8, top, width: G.cols.qty[0] - S.bulletLeft - 12, lineHeight: S.extraLine / S.size })}>
              {row.item.description}
            </Text>
            {row.item.quantity.trim() ? (
              <Text style={abs({ ...text, ...colBox(G.cols.qty), top, textAlign: "center" })}>{row.item.quantity.trim()}</Text>
            ) : null}
            <Text style={abs({ ...text, left: S.valueLeft, top })}>{formatMoneyPlain(itemAmount(row.item), data.currency)}</Text>
          </View>
        );
      })}
    </>
  );
}

function SimpleTotal({ data, top, theme }: { data: InvoiceData; top: number; theme: Theme }) {
  const t = computeTotals(data);
  return (
    <Text style={abs({ left: 0, width: G.pageW, top: top + 26, textAlign: "center", fontFamily: "Montserrat", fontWeight: 700, fontSize: S.totalSize * theme.scale })}>
      <Text style={{ color: S.totalGreen }}>TOTAL: </Text>
      <Text style={{ color: theme.total }}>{formatMoneyPlain(t.amountDue, data.currency)}</Text>
    </Text>
  );
}

const L = G.lh;
const lk = (n: number) => n * L.k;

/** The letterhead artwork (shapes only) with the editable details drawn on top. */
function LetterheadFrame({ data }: { data: InvoiceData }) {
  const b = data.business;
  const bold = { fontFamily: "Montserrat", fontWeight: 700 };
  const address = ["ADDRESS:", ...b.letterheadAddress.split("\n")].filter((l) => l.trim() !== "").slice(0, 6);
  const phones = ["TEL:", ...b.letterheadPhones.split("\n")].filter((l) => l.trim() !== "").slice(0, 4);
  const logoH = lk(L.logo.width) / (1572 / 424);
  return (
    <>
      {/* eslint-disable-next-line jsx-a11y/alt-text */}
      <Image src={letterheadBg()} style={abs({ left: 0, top: 0, right: 0, bottom: 0 })} />
      {/* eslint-disable-next-line jsx-a11y/alt-text */}
      <Image
        src={logo()}
        style={abs({ left: lk(L.logo.left), top: lk(L.logo.top) + (lk(L.logo.height) - logoH) / 2, width: lk(L.logo.width), height: logoH })}
      />
      {address.map((line, i) => (
        <Text
          key={i}
          style={abs({ ...bold, right: G.pageW - lk(L.address.right), top: lk(L.address.tops[i] ?? L.address.tops[4] + (i - 4) * 12.2), fontSize: lk(L.address.size), letterSpacing: L.address.spacing, color: "#ffffff", textAlign: "right" })}
        >
          {line}
        </Text>
      ))}
      <Text
        style={abs({ ...bold, left: lk(L.rc.left), width: lk(L.rc.right - L.rc.left), top: lk(L.rc.top), fontSize: lk(L.rc.size), color: "#ffffff", textAlign: "center" })}
      >
        {b.rc}
      </Text>
      {phones.map((line, i) => (
        <Text
          key={i}
          style={abs({ ...bold, left: lk(L.tel.center) - 90, width: 180, top: lk(L.tel.tops[i] ?? L.tel.tops[2] + (i - 2) * 11.7), fontSize: lk(L.tel.size), color: "#ffffff", textAlign: "center" })}
        >
          {line}
        </Text>
      ))}
      <Text style={abs({ ...bold, left: lk(L.email.left), top: lk(L.email.top), fontSize: lk(L.email.size), color: "#000000" })}>{b.email}</Text>
    </>
  );
}

function LetterheadBody({ data, page, theme }: { data: InvoiceData; page: PagePlan; theme: Theme }) {
  const text = { fontFamily: "Montserrat", fontWeight: 600, fontSize: L.size, color: "#111111" };
  const size = L.size * theme.scale;
  const rowH = baseRow("letterhead", theme);
  const hasItems = data.items.length > 0;
  return (
    <>
      {page.first && data.heading.trim() ? (
        <Text style={abs({ ...text, fontWeight: 700, fontSize: 11, left: 22.5, top: L.contentTop, width: 550 })}>{data.heading}</Text>
      ) : null}
      {page.first && data.body.trim() ? (
        <Text
          style={abs({
            fontFamily: "Montserrat",
            fontSize: 10,
            lineHeight: L.bodyLine / 10,
            color: "#111111",
            left: 22.5,
            top: L.contentTop + (data.heading.trim() ? L.headingGap : 0),
            width: 550,
          })}
        >
          {data.body}
        </Text>
      ) : null}
      {page.rows.map((row, r) => {
        if (!row.item) return null;
        const line = { ...text, fontSize: size, color: theme.text, fontWeight: itemWeight(row.item, "letterhead", theme.boldAll) };
        const top = row.top + (rowH - size * 1.2) / 2 - (L.row - L.size * 1.2) / 2;
        return (
          <View key={r}>
            <Text style={abs({ ...line, left: L.itemLeft, top, width: L.priceLeft - L.itemLeft - 12, lineHeight: L.extraLine / L.size })}>
              {row.item.quantity.trim() ? `${row.item.quantity.trim()} x ${row.item.description}` : row.item.description}
            </Text>
            <Text style={abs({ ...line, left: L.priceLeft, top, color: theme.accent })}>
              {formatMoneyPlain(itemAmount(row.item), data.currency)}
            </Text>
          </View>
        );
      })}
      {page.last && hasItems ? (
        <Text style={abs({ left: 0, width: G.pageW, top: page.rowsEnd + 16, textAlign: "center", fontFamily: "Montserrat", fontWeight: 700, fontSize: L.totalSize * theme.scale, letterSpacing: 2.2 })}>
          <Text style={{ color: L.red }}>TOTAL : </Text>
          <Text style={{ color: theme.total }}>{formatMoneyPlain(computeTotals(data).amountDue, data.currency)}</Text>
        </Text>
      ) : null}
    </>
  );
}

export function InvoiceDocument({ data }: { data: InvoiceData }) {
  registerFonts();
  const simple = data.style === "simple";
  const letterhead = data.style === "letterhead";
  const pages = planFor(data);
  const theme = themeOf(data);
  const cur = currencyFor(data.currency);
  const cellSize = G.label.size * theme.scale;
  const stdRow = baseRow("standard", theme);
  return (
    <Document title={`${data.title} ${data.invoiceNo}`.trim()} author={data.business.name} creator="MA Automobile" producer="MA Automobile">
      {pages.map((page) => (
        <Page key={page.index} size="A4" style={{ position: "relative", backgroundColor: "#ffffff" }}>
          {letterhead ? <LetterheadFrame data={data} /> : null}
          {letterhead ? <LetterheadBody data={data} page={page} theme={theme} /> : null}
          {letterhead ? null : page.first ? (
            <Header data={data} />
          ) : (
            <Text style={abs({ left: G.table.left, top: 18, fontFamily: "Montserrat", fontSize: 7.5, color: "#666666" })}>
              {`${data.title} ${data.invoiceNo}`.trim()} (continued)
            </Text>
          )}
          {letterhead ? null : simple ? (
            <SimpleTableHeader top={page.tableTop} accent={theme.accent} />
          ) : (
            <TableHeader top={page.tableTop} accent={theme.accent} />
          )}
          {simple ? <SimpleRows data={data} page={page} theme={theme} /> : null}
          {simple && page.last ? <SimpleTotal data={data} top={page.rowsEnd} theme={theme} /> : null}
          {!simple && !letterhead && page.rows.map((row, r) => {
            const amount = row.item ? itemAmount(row.item) : null;
            const textTop = row.top + (stdRow - cellSize * 1.2) / 2;
            const cellText = {
              fontFamily: "Montserrat",
              fontSize: cellSize,
              color: theme.text,
              fontWeight: row.item ? itemWeight(row.item, "standard", theme.boldAll) : 400,
            };
            return (
              <View key={r}>
                {row.stripe ? (
                  <View
                    style={abs({ left: G.table.left, top: row.top, width: G.table.width, height: row.height, backgroundColor: C.stripe })}
                  />
                ) : null}
                {row.item ? (
                  <>
                    <Text
                      style={abs({
                        ...cellText,
                        left: G.cols.item[0] + G.itemPad,
                        width: G.cols.item[1] - G.cols.item[0] - G.itemPad - 6,
                        top: textTop,
                        lineHeight: G.table.extraLine / G.label.size,
                      })}
                    >
                      {row.item.description}
                    </Text>
                    <Text style={abs({ ...cellText, ...colBox(G.cols.qty), top: textTop, textAlign: "center" })}>
                      {formatQuantity(row.item.quantity)}
                    </Text>
                    <Text style={abs({ ...cellText, ...colBox(G.cols.price), top: textTop, textAlign: "center" })}>
                      {priceCellFor(row.item, cur.code)}
                    </Text>
                    <Text style={abs({ ...cellText, left: G.amountLeft, top: textTop })}>
                      {formatTotal(amount, cur.code)}
                    </Text>
                  </>
                ) : null}
              </View>
            );
          })}
          {!simple && !letterhead && page.last ? <Footer data={data} top={page.rowsEnd} theme={theme} /> : null}
          {pages.length > 1 ? (
            <Text
              style={abs({ right: 18, bottom: letterhead ? 64 : 10, fontFamily: "Montserrat", fontSize: 7, color: "#777777" })}
            >{`Page ${page.index + 1} of ${pages.length}`}</Text>
          ) : null}
        </Page>
      ))}
    </Document>
  );
}

export async function renderInvoicePdf(data: InvoiceData): Promise<Buffer> {
  return renderToBuffer(<InvoiceDocument data={data} />);
}
