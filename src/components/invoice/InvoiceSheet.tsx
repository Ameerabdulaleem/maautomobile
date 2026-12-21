import {
  computeTotals,
  formatDate,
  formatMoney,
  formatPriceCell,
  formatQuantity,
  G,
  itemAmount,
  type InvoiceData,
  type PagePlan,
} from "@/lib/invoice/model";

/*
 * The on screen and printed invoice. Same measurements (in points) as the PDF,
 * so what you see here is what you download.
 */

const C = G.colors;
const pt = (n: number) => `${n}pt`;
const MONT = "var(--font-inv), Montserrat, sans-serif";
const HELV = "Helvetica, Arial, sans-serif";

type Style = React.CSSProperties;
const abs = (s: Style): Style => ({ position: "absolute", whiteSpace: "pre", ...s });

function colBox(col: readonly [number, number]): Style {
  return { left: pt(col[0]), width: pt(col[1] - col[0]), textAlign: "center" };
}

function Header({ data }: { data: InvoiceData }) {
  const b = data.business;
  const company = [b.name, b.rc, b.phone, b.email, ...b.address.split("\n")];
  const label: Style = { fontFamily: MONT, fontWeight: 600, fontSize: pt(G.label.size), lineHeight: 1.2 };
  const value: Style = { fontFamily: MONT, fontWeight: 500, fontSize: pt(G.label.size), lineHeight: 1.2 };
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/invoice-logo.png"
        alt=""
        style={abs({ left: pt(G.logo.left), top: pt(G.logo.top), width: pt(G.logo.width), height: pt(G.logo.height) })}
      />
      <div style={abs({ left: pt(G.tagline.left), top: pt(G.tagline.top), fontFamily: MONT, fontSize: pt(G.tagline.size), lineHeight: 1.2 })}>
        {b.tagline}
      </div>
      <div style={abs({ right: pt(G.title.right), top: pt(G.title.top), fontFamily: HELV, fontSize: pt(G.title.size), lineHeight: 1.2 })}>
        {data.title}
      </div>
      <div style={abs({ right: pt(G.company.right), top: pt(G.company.top), textAlign: "right" })}>
        {company
          .filter((l) => l.trim() !== "")
          .map((l, i) => (
            <div
              key={i}
              style={{
                fontFamily: HELV,
                fontWeight: 700,
                fontSize: pt(G.company.size),
                height: pt(G.company.line),
                lineHeight: 1.2,
                color: l === b.email ? C.link : C.ink,
                textDecoration: l === b.email ? "underline" : undefined,
              }}
            >
              {l}
            </div>
          ))}
      </div>
      <div style={abs({ left: pt(G.rule.left), right: pt(G.rule.right), top: pt(G.rule.top), height: pt(G.rule.height), background: C.green })} />
      <div style={abs({ ...label, left: pt(G.to.left), top: pt(G.to.top) })}>TO:</div>
      <div style={abs({ ...value, left: pt(G.to.valueLeft), top: pt(G.to.top), width: pt(G.to.valueWidth), lineHeight: 1.25 })}>{data.to}</div>
      <div style={abs({ ...label, left: pt(G.meta.left), top: pt(G.meta.top1) })}>Invoice No:</div>
      <div style={abs({ ...value, left: pt(G.meta.valueLeft), top: pt(G.meta.top1) })}>{data.invoiceNo}</div>
      <div style={abs({ ...label, left: pt(G.meta.left), top: pt(G.meta.top2) })}>Date:</div>
      <div style={abs({ ...value, left: pt(G.meta.valueLeft), top: pt(G.meta.top2) })}>{formatDate(data.date)}</div>
    </>
  );
}

function TableHeader({ top }: { top: number }) {
  const cell: Style = { fontFamily: MONT, fontWeight: 500, fontSize: pt(G.label.size), color: "#fff", lineHeight: pt(G.table.headerH) };
  return (
    <>
      <div style={abs({ left: pt(G.table.left), top: pt(top), width: pt(G.table.width), height: pt(G.table.headerH), background: C.header })} />
      <div style={abs({ ...cell, left: pt(G.cols.item[0] + G.itemPad), top: pt(top) })}>Item</div>
      <div style={abs({ ...cell, ...colBox(G.cols.qty), top: pt(top) })}>Quantity</div>
      <div style={abs({ ...cell, ...colBox(G.cols.price), top: pt(top) })}>Price</div>
      <div style={abs({ ...cell, ...colBox(G.cols.amount), top: pt(top) })}>Amount</div>
    </>
  );
}

function Footer({ data, top }: { data: InvoiceData; top: number }) {
  const t = computeTotals(data);
  const pay = data.payment;
  const payLine: Style = { fontFamily: MONT, fontSize: pt(9.2), letterSpacing: pt(0.35), lineHeight: 1.2 };
  const payLines = [
    pay.intro,
    `ACCT NO : ${pay.accountNo}`,
    pay.accountName ? `ACCT NAME : ${pay.accountName}` : "",
    pay.bank ? `BANK : ${pay.bank}` : "",
  ];
  const lbl: Style = { fontFamily: MONT, fontWeight: 600, fontSize: pt(9), lineHeight: 1.2 };
  const val: Style = { ...lbl, textAlign: "right", width: pt(140) };
  return (
    <>
      <div style={abs({ left: pt(21.1), top: pt(top + 38.5), fontFamily: "var(--font-inv-head), Oswald, sans-serif", fontWeight: 700, fontSize: pt(15.5), lineHeight: 1.2, color: C.red })}>
        {pay.heading}
      </div>
      {payLines.map((l, i) => (l ? <div key={i} style={abs({ ...payLine, left: pt(21.1), top: pt(top + 59 + i * 13.3) })}>{l}</div> : null))}
      <div style={abs({ ...payLine, left: pt(21.1), top: pt(top + 124) })}>{pay.thanks}</div>

      <div style={abs({ ...lbl, right: pt(G.pageW - 401.9), top: pt(top + 46) })}>Subtotal:</div>
      <div style={abs({ ...val, right: pt(50.7), top: pt(top + 46) })}>{formatMoney(t.subtotal, data.currency)}</div>
      <div style={abs({ ...lbl, right: pt(G.pageW - 401.9), top: pt(top + 70.5), color: C.totalGreen })}>Total:</div>
      <div style={abs({ ...val, right: pt(50.7), top: pt(top + 70.5) })}>{formatMoney(t.total, data.currency)}</div>
      <div style={abs({ left: pt(341.1), top: pt(top + 92.3), width: pt(206), height: pt(1.8), background: C.header })} />
      <div
        style={abs({
          left: pt(339.4),
          top: pt(top + 99.5),
          width: pt(212.8),
          height: pt(26.2),
          background: C.dueBox,
          borderRight: "0.8pt solid #c9c9c9",
          borderBottom: "0.8pt solid #c9c9c9",
        })}
      />
      <div style={abs({ ...lbl, left: pt(344), top: pt(top + 108), color: C.red })}>Amount due:</div>
      <div style={abs({ ...val, fontWeight: 700, right: pt(G.pageW - 546), top: pt(top + 108) })}>{formatMoney(t.amountDue, data.currency)}</div>

      <div style={abs({ fontFamily: MONT, fontWeight: 600, fontSize: pt(9.2), lineHeight: 1.2, left: pt(11.4), top: pt(top + 139.5) })}>{data.noteTitle}</div>
      <div
        style={abs({
          fontFamily: MONT,
          fontSize: pt(9.2),
          lineHeight: 1.47,
          left: pt(11.4),
          top: pt(top + 152.5),
          width: pt(576),
          whiteSpace: "pre-wrap",
        })}
      >
        {data.note}
      </div>
    </>
  );
}

export function InvoicePage({ data, page, pageCount }: { data: InvoiceData; page: PagePlan; pageCount: number }) {
  const cell: Style = { fontFamily: MONT, fontSize: pt(G.label.size), lineHeight: 1.2 };
  return (
    <div
      className="invoice-page"
      style={{ position: "relative", width: pt(G.pageW), height: pt(G.pageH), background: "#fff", color: C.ink, overflow: "hidden" }}
    >
      {page.first ? (
        <Header data={data} />
      ) : (
        <div style={abs({ left: pt(G.table.left), top: pt(18), fontFamily: MONT, fontSize: pt(7.5), color: "#666" })}>
          {`${data.title} ${data.invoiceNo}`.trim()} (continued)
        </div>
      )}
      <TableHeader top={page.tableTop} />
      {page.rows.map((row, r) => {
        const textTop = row.top + (G.table.row - G.label.size * 1.2) / 2;
        return (
          <div key={r}>
            {row.stripe ? (
              <div style={abs({ left: pt(G.table.left), top: pt(row.top), width: pt(G.table.width), height: pt(row.height), background: C.stripe })} />
            ) : null}
            {row.item ? (
              <>
                <div
                  style={abs({
                    ...cell,
                    left: pt(G.cols.item[0] + G.itemPad),
                    width: pt(G.cols.item[1] - G.cols.item[0] - G.itemPad - 6),
                    top: pt(textTop),
                    lineHeight: pt(G.table.extraLine),
                    whiteSpace: "pre-wrap",
                    overflowWrap: "anywhere",
                  })}
                >
                  {row.item.description}
                </div>
                <div style={abs({ ...cell, ...colBox(G.cols.qty), top: pt(textTop) })}>{formatQuantity(row.item.quantity)}</div>
                <div style={abs({ ...cell, ...colBox(G.cols.price), top: pt(textTop) })}>{formatPriceCell(row.item.price, data.currency)}</div>
                <div style={abs({ ...cell, ...colBox(G.cols.amount), top: pt(textTop) })}>{formatMoney(itemAmount(row.item), data.currency)}</div>
              </>
            ) : null}
          </div>
        );
      })}
      {page.last ? <Footer data={data} top={page.rowsEnd} /> : null}
      {pageCount > 1 ? (
        <div style={abs({ right: pt(18), bottom: pt(10), fontFamily: MONT, fontSize: pt(7), color: "#777" })}>
          {`Page ${page.index + 1} of ${pageCount}`}
        </div>
      ) : null}
    </div>
  );
}
