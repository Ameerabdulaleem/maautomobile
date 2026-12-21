import "server-only";
import path from "node:path";
import { readFileSync } from "node:fs";
import { Document, Font, Image, Link, Page, renderToBuffer, Text, View } from "@react-pdf/renderer";
import {
  computeTotals,
  currencyFor,
  formatDate,
  formatMoney,
  formatMoneyPlain,
  formatPriceCell,
  formatQuantity,
  G,
  itemAmount,
  type InvoiceData,
  type PagePlan,
  planPages,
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
  Font.register({ family: "Oswald", src: path.join(ASSETS, "fonts", "Oswald-700.ttf"), fontWeight: 700 });
  // Keep words whole; never split them with hyphens.
  Font.registerHyphenationCallback((word) => [word]);
  fontsReady = true;
}

let logoData: Buffer | null = null;
function logo(): Buffer {
  if (!logoData) logoData = readFileSync(path.join(ASSETS, "invoice-logo.png"));
  return logoData;
}

const C = G.colors;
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
      <Text style={abs({ left: G.tagline.left, top: G.tagline.top, fontFamily: "Montserrat", fontSize: G.tagline.size, color: C.ink })}>
        {b.tagline}
      </Text>
      <Text
        style={abs({ right: G.title.right, top: G.title.top, fontFamily: "Helvetica", fontSize: G.title.size, color: C.ink })}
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
                fontFamily: "Helvetica-Bold",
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
              style={{ fontFamily: "Helvetica-Bold", fontSize: G.company.size, height: G.company.line, textAlign: "right", color: C.ink }}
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
      <View style={abs({ left: G.to.valueLeft, top: G.to.top, width: G.to.valueWidth })}>
        {lines(data.to).map((l, i) => (
          <Text key={i} style={{ fontFamily: "Montserrat", fontWeight: 500, fontSize: G.label.size, lineHeight: 1.25 }}>
            {l}
          </Text>
        ))}
      </View>
      <Text style={abs({ left: G.meta.left, top: G.meta.top1, fontFamily: "Montserrat", fontWeight: 600, fontSize: G.label.size })}>
        Invoice No:
      </Text>
      <Text style={abs({ left: G.meta.valueLeft, top: G.meta.top1, fontFamily: "Montserrat", fontWeight: 500, fontSize: G.label.size })}>
        {data.invoiceNo}
      </Text>
      <Text style={abs({ left: G.meta.left, top: G.meta.top2, fontFamily: "Montserrat", fontWeight: 600, fontSize: G.label.size })}>
        Date:
      </Text>
      <Text style={abs({ left: G.meta.valueLeft, top: G.meta.top2, fontFamily: "Montserrat", fontWeight: 500, fontSize: G.label.size })}>
        {formatDate(data.date)}
      </Text>
    </>
  );
}

function colBox(col: readonly [number, number]) {
  return { left: col[0], width: col[1] - col[0] };
}

function TableHeader({ top }: { top: number }) {
  const cell = { fontFamily: "Montserrat", fontWeight: 500, fontSize: G.label.size, color: "#ffffff" };
  const y = top + (G.table.headerH - G.label.size * 1.2) / 2;
  return (
    <>
      <View style={abs({ left: G.table.left, top, width: G.table.width, height: G.table.headerH, backgroundColor: C.header })} />
      <Text style={abs({ ...cell, left: G.cols.item[0] + G.itemPad, top: y })}>Item</Text>
      <Text style={abs({ ...cell, ...colBox(G.cols.qty), top: y, textAlign: "center" })}>Quantity</Text>
      <Text style={abs({ ...cell, ...colBox(G.cols.price), top: y, textAlign: "center" })}>Price</Text>
      <Text style={abs({ ...cell, ...colBox(G.cols.amount), top: y, textAlign: "center" })}>Amount</Text>
    </>
  );
}

function Footer({ data, top }: { data: InvoiceData; top: number }) {
  const t = computeTotals(data);
  const pay = data.payment;
  const payLine = { fontFamily: "Montserrat", fontSize: 9.2, letterSpacing: 0.35, color: C.ink };
  const payLines = [
    pay.intro,
    pay.accountNo ? `ACCT NO : ${pay.accountNo}` : "ACCT NO : ",
    pay.accountName ? `ACCT NAME : ${pay.accountName}` : "",
    pay.bank ? `BANK : ${pay.bank}` : "",
  ];
  const valueStyle = { fontFamily: "Montserrat", fontWeight: 600, fontSize: 9, textAlign: "right" as const };
  return (
    <>
      <Text style={abs({ left: 21.1, top: top + 38.5, fontFamily: "Oswald", fontWeight: 700, fontSize: 15.5, color: C.red })}>
        {pay.heading}
      </Text>
      {payLines.map((l, i) =>
        l ? (
          <Text key={i} style={abs({ ...payLine, left: 21.1, top: top + 59 + i * 13.3 })}>
            {l}
          </Text>
        ) : null,
      )}
      <Text style={abs({ ...payLine, left: 21.1, top: top + 124 })}>{pay.thanks}</Text>

      <Text style={abs({ right: G.pageW - 401.9, top: top + 46, fontFamily: "Montserrat", fontWeight: 600, fontSize: 9 })}>
        Subtotal:
      </Text>
      <Text style={abs({ ...valueStyle, right: 50.7, top: top + 46, width: 140 })}>{formatMoney(t.subtotal, data.currency)}</Text>
      <Text
        style={abs({ right: G.pageW - 401.9, top: top + 70.5, fontFamily: "Montserrat", fontWeight: 600, fontSize: 9, color: C.totalGreen })}
      >
        Total:
      </Text>
      <Text style={abs({ ...valueStyle, right: 50.7, top: top + 70.5, width: 140 })}>{formatMoney(t.total, data.currency)}</Text>
      <View style={abs({ left: 341.1, top: top + 92.3, width: 206, height: 1.8, backgroundColor: C.header })} />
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
      <Text style={abs({ ...valueStyle, right: G.pageW - 546, top: top + 108, width: 140, fontWeight: 700 })}>
        {formatMoney(t.amountDue, data.currency)}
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

function SimpleTableHeader({ top }: { top: number }) {
  const cell = { fontFamily: "Montserrat", fontWeight: 600, fontSize: S.headerSize, color: S.headerText };
  const y = top + (G.table.headerH - S.headerSize * 1.2) / 2;
  return (
    <>
      <View style={abs({ left: G.table.left, top, width: G.table.width, height: G.table.headerH, backgroundColor: S.headerBg })} />
      <Text style={abs({ ...cell, left: G.table.left + 15, top: y })}>Item</Text>
      <Text style={abs({ ...cell, ...colBox(G.cols.qty), top: y, textAlign: "center" })}>Quantity</Text>
      <Text style={abs({ ...cell, ...colBox(G.cols.price), top: y, textAlign: "center" })}>Price</Text>
      <Text style={abs({ ...cell, ...colBox(G.cols.amount), top: y, textAlign: "center" })}>Amount</Text>
    </>
  );
}

function SimpleRows({ data, page }: { data: InvoiceData; page: PagePlan }) {
  const text = { fontFamily: "Montserrat", fontSize: S.size, color: "#1b1b1b" };
  return (
    <>
      {page.rows.map((row, r) => {
        if (!row.item) return null;
        const top = row.top + (S.row - S.size * 1.25) / 2;
        return (
          <View key={r}>
            <View style={abs({ left: S.bulletLeft, top: top + S.size * 0.62 - 1.9, width: 3.8, height: 3.8, borderRadius: 1.9, backgroundColor: "#1b1b1b" })} />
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

function SimpleTotal({ data, top }: { data: InvoiceData; top: number }) {
  const t = computeTotals(data);
  return (
    <Text style={abs({ left: 0, width: G.pageW, top: top + 26, textAlign: "center", fontFamily: "Montserrat", fontWeight: 700, fontSize: S.totalSize })}>
      <Text style={{ color: S.totalGreen }}>TOTAL: </Text>
      <Text style={{ color: S.totalRed }}>{formatMoneyPlain(t.amountDue, data.currency)}</Text>
    </Text>
  );
}

export function InvoiceDocument({ data }: { data: InvoiceData }) {
  registerFonts();
  const simple = data.style === "simple";
  const pages = planPages(data.items, data.style);
  const cur = currencyFor(data.currency);
  const cellText = { fontFamily: "Montserrat", fontSize: G.label.size, color: C.ink };
  return (
    <Document title={`${data.title} ${data.invoiceNo}`.trim()} author={data.business.name} creator="MA Automobile" producer="MA Automobile">
      {pages.map((page) => (
        <Page key={page.index} size="A4" style={{ position: "relative", backgroundColor: "#ffffff" }}>
          {page.first ? (
            <Header data={data} />
          ) : (
            <Text style={abs({ left: G.table.left, top: 18, fontFamily: "Montserrat", fontSize: 7.5, color: "#666666" })}>
              {`${data.title} ${data.invoiceNo}`.trim()} (continued)
            </Text>
          )}
          {simple ? <SimpleTableHeader top={page.tableTop} /> : <TableHeader top={page.tableTop} />}
          {simple ? <SimpleRows data={data} page={page} /> : null}
          {simple && page.last ? <SimpleTotal data={data} top={page.rowsEnd} /> : null}
          {!simple && page.rows.map((row, r) => {
            const amount = row.item ? itemAmount(row.item) : null;
            const textTop = row.top + (G.table.row - G.label.size * 1.2) / 2;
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
                      {formatPriceCell(row.item.price, cur.code)}
                    </Text>
                    <Text style={abs({ ...cellText, ...colBox(G.cols.amount), top: textTop, textAlign: "center" })}>
                      {formatMoney(amount, cur.code)}
                    </Text>
                  </>
                ) : null}
              </View>
            );
          })}
          {!simple && page.last ? <Footer data={data} top={page.rowsEnd} /> : null}
          {pages.length > 1 ? (
            <Text
              style={abs({ right: 18, bottom: 10, fontFamily: "Montserrat", fontSize: 7, color: "#777777" })}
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
