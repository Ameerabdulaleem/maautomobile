import {
  computeTotals,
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
  type Theme,
  themeOf,
} from "@/lib/invoice/model";

const L = G.lh;
const lk = (n: number) => n * L.k;

/*
 * The on screen and printed invoice. Same measurements (in points) as the PDF,
 * so what you see here is what you download.
 */

const C = G.colors;
const pt = (n: number) => `${n}pt`;
const MONT = "var(--font-inv), Montserrat, sans-serif";
const HELV = "Helvetica, Arial, 'Liberation Sans', sans-serif";
/** The Amount due figure, set larger than Subtotal and Total (same as the PDF). */
const DUE_SIZE = 12.5;
/** Account number, account name and bank lines (same as the PDF). */
const BANK_SIZE = 10.4;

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
      <div style={abs({ left: pt(G.tagline.left), top: pt(G.tagline.top), fontFamily: MONT, fontWeight: 600, fontSize: pt(G.tagline.size), lineHeight: 1.2 })}>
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
      <div style={abs({ left: pt(G.to.valueLeft), top: pt(G.to.top - G.to.nameLift), width: pt(G.to.valueWidth), whiteSpace: "normal" })}>
        {data.to.split("\n").map((l, i) => (
          <div
            key={i}
            style={
              i === 0
                ? { fontFamily: MONT, fontWeight: 700, fontSize: pt(G.to.nameSize), lineHeight: 1.2, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }
                : { ...value, lineHeight: 1.25, whiteSpace: "pre-wrap" }
            }
          >
            {l}
          </div>
        ))}
      </div>
      <div style={abs({ ...value, left: pt(G.meta.left), top: pt(G.meta.top1) })}>
        <span style={{ fontWeight: 600 }}>Invoice No:</span>
        {`  ${data.invoiceNo}`}
      </div>
      <div style={abs({ ...value, left: pt(G.meta.left), top: pt(G.meta.top2) })}>
        <span style={{ fontWeight: 600 }}>Date:</span>
        {`  ${formatDate(data.date)}`}
      </div>
    </>
  );
}

function TableHeader({ top, accent }: { top: number; accent: string }) {
  const cell: Style = { fontFamily: MONT, fontWeight: 500, fontSize: pt(G.label.size), color: "#fff", lineHeight: pt(G.table.headerH) };
  return (
    <>
      <div style={abs({ left: pt(G.table.left), top: pt(top), width: pt(G.table.width), height: pt(G.table.headerH), background: accent })} />
      <div style={abs({ ...cell, left: pt(G.cols.item[0] + G.itemPad), top: pt(top) })}>Item</div>
      <div style={abs({ ...cell, ...colBox(G.cols.qty), top: pt(top) })}>Quantity</div>
      <div style={abs({ ...cell, ...colBox(G.cols.price), top: pt(top) })}>Price</div>
      <div style={abs({ ...cell, left: pt(G.amountLeft), top: pt(top) })}>Amount</div>
    </>
  );
}

function Footer({ data, top, theme }: { data: InvoiceData; top: number; theme: Theme }) {
  const t = computeTotals(data);
  const pay = data.payment;
  const payLine: Style = { fontFamily: MONT, fontSize: pt(9.2), letterSpacing: pt(0.35), lineHeight: 1.2 };
  const payLines = [
    pay.intro,
    `ACCT NO : ${pay.accountNo}`,
    pay.accountName ? `ACCT NAME : ${pay.accountName}` : "",
    pay.bank ? `BANK : ${pay.bank}` : "",
  ];
  const bankLine: Style = { ...payLine, fontWeight: 700, fontSize: pt(BANK_SIZE), letterSpacing: pt(0.2) };
  const lbl: Style = { fontFamily: MONT, fontWeight: 600, fontSize: pt(9), lineHeight: 1.2 };
  const val: Style = { ...lbl, left: pt(G.totalsLeft) };
  return (
    <>
      <div style={abs({ left: pt(21.1), top: pt(top + 38.5), fontFamily: "var(--font-inv-head), Oswald, sans-serif", fontWeight: 700, fontSize: pt(15.5), lineHeight: 1.2, color: C.red })}>
        {pay.heading}
      </div>
      {payLines.map((l, i) =>
        l ? (
          <div key={i} style={abs({ ...(i === 0 ? payLine : bankLine), left: pt(21.1), top: pt(top + 58 + i * 14.6), width: pt(310), overflow: "hidden" })}>
            {l}
          </div>
        ) : null,
      )}
      <div style={abs({ ...payLine, left: pt(21.1), top: pt(top + 124) })}>{pay.thanks}</div>

      <div style={abs({ ...lbl, right: pt(G.pageW - 401.9), top: pt(top + 46) })}>Subtotal:</div>
      <div style={abs({ ...val, top: pt(top + 46) })}>{formatTotal(t.subtotal, data.currency)}</div>
      <div style={abs({ ...lbl, right: pt(G.pageW - 401.9), top: pt(top + 70.5), color: C.totalGreen })}>Total:</div>
      <div style={abs({ ...val, top: pt(top + 70.5) })}>{formatTotal(t.total, data.currency)}</div>
      <div style={abs({ left: pt(341.1), top: pt(top + 92.3), width: pt(206), height: pt(1.8), background: theme.accent })} />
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
      <div
        style={abs({
          ...val,
          fontWeight: 700,
          fontSize: pt(DUE_SIZE),
          color: theme.total,
          top: pt(top + 99.5 + (26.2 - DUE_SIZE * 1.2) / 2),
        })}
      >
        {formatTotal(t.amountDue, data.currency)}
      </div>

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

const S = G.simple;

function SimpleTableHeader({ top, accent }: { top: number; accent: string }) {
  const cell: Style = { fontFamily: MONT, fontWeight: 600, fontSize: pt(S.headerSize), color: S.headerText, lineHeight: pt(G.table.headerH) };
  return (
    <>
      <div style={abs({ left: pt(G.table.left), top: pt(top), width: pt(G.table.width), height: pt(G.table.headerH), background: accent })} />
      <div style={abs({ ...cell, left: pt(G.table.left + 15), top: pt(top) })}>Item</div>
      <div style={abs({ ...cell, ...colBox(G.cols.qty), top: pt(top) })}>Quantity</div>
      <div style={abs({ ...cell, ...colBox(G.cols.price), top: pt(top) })}>Price</div>
      <div style={abs({ ...cell, ...colBox(G.cols.amount), top: pt(top) })}>Amount</div>
    </>
  );
}

function SimpleBody({ data, page, theme }: { data: InvoiceData; page: PagePlan; theme: Theme }) {
  const size = S.size * theme.scale;
  const dot = 3.8 * theme.scale;
  const rowH = baseRow("simple", theme);
  return (
    <>
      {page.rows.map((row, r) => {
        if (!row.item) return null;
        const text: Style = { fontFamily: MONT, fontSize: pt(size), color: theme.text, lineHeight: 1.25, fontWeight: itemWeight(row.item, "simple", theme.boldAll) };
        const top = row.top + (rowH - size * 1.25) / 2;
        return (
          <div key={r}>
            <div style={abs({ left: pt(S.bulletLeft), top: pt(top + size * 0.62 - dot / 2), width: pt(dot), height: pt(dot), borderRadius: "50%", background: theme.text })} />
            <div
              style={abs({
                ...text,
                left: pt(S.bulletLeft + 8),
                top: pt(top),
                width: pt(G.cols.qty[0] - S.bulletLeft - 12),
                lineHeight: pt(S.extraLine * theme.scale),
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere",
              })}
            >
              {row.item.description}
            </div>
            {row.item.quantity.trim() ? <div style={abs({ ...text, ...colBox(G.cols.qty), top: pt(top) })}>{row.item.quantity.trim()}</div> : null}
            <div style={abs({ ...text, left: pt(S.valueLeft), top: pt(top) })}>{formatMoneyPlain(itemAmount(row.item), data.currency)}</div>
          </div>
        );
      })}
      {page.last ? (
        <div
          style={abs({
            left: 0,
            width: pt(G.pageW),
            top: pt(page.rowsEnd + 26),
            textAlign: "center",
            fontFamily: MONT,
            fontWeight: 700,
            fontSize: pt(S.totalSize * theme.scale),
            lineHeight: 1.2,
          })}
        >
          <span style={{ color: S.totalGreen }}>TOTAL: </span>
          <span style={{ color: theme.total }}>{formatMoneyPlain(computeTotals(data).amountDue, data.currency)}</span>
        </div>
      ) : null}
    </>
  );
}

function LetterheadFrame({ data }: { data: InvoiceData }) {
  const b = data.business;
  const bold: Style = { fontFamily: MONT, fontWeight: 700, lineHeight: 1.2 };
  const address = ["ADDRESS:", ...b.letterheadAddress.split("\n")].filter((l) => l.trim() !== "").slice(0, 6);
  const phones = ["TEL:", ...b.letterheadPhones.split("\n")].filter((l) => l.trim() !== "").slice(0, 4);
  const logoH = lk(L.logo.width) / (1572 / 424);
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/letterhead-bg.png" alt="" style={abs({ left: 0, top: 0, width: pt(G.pageW), height: pt(G.pageH) })} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/invoice-logo.png"
        alt=""
        style={abs({ left: pt(lk(L.logo.left)), top: pt(lk(L.logo.top) + (lk(L.logo.height) - logoH) / 2), width: pt(lk(L.logo.width)), height: pt(logoH) })}
      />
      {address.map((line, i) => (
        <div
          key={i}
          style={abs({
            ...bold,
            right: pt(G.pageW - lk(L.address.right)),
            top: pt(lk(L.address.tops[i] ?? L.address.tops[4] + (i - 4) * 12.2)),
            fontSize: pt(lk(L.address.size)),
            letterSpacing: pt(L.address.spacing),
            color: "#fff",
          })}
        >
          {line}
        </div>
      ))}
      <div style={abs({ ...bold, left: pt(lk(L.rc.left)), width: pt(lk(L.rc.right - L.rc.left)), top: pt(lk(L.rc.top)), fontSize: pt(lk(L.rc.size)), color: "#fff", textAlign: "center" })}>
        {b.rc}
      </div>
      {phones.map((line, i) => (
        <div
          key={i}
          style={abs({ ...bold, left: pt(lk(L.tel.center) - 90), width: pt(180), top: pt(lk(L.tel.tops[i] ?? L.tel.tops[2] + (i - 2) * 11.7)), fontSize: pt(lk(L.tel.size)), color: "#fff", textAlign: "center" })}
        >
          {line}
        </div>
      ))}
      <div style={abs({ ...bold, left: pt(lk(L.email.left)), top: pt(lk(L.email.top)), fontSize: pt(lk(L.email.size)), color: "#000" })}>{b.email}</div>
    </>
  );
}

function LetterheadBody({ data, page, theme }: { data: InvoiceData; page: PagePlan; theme: Theme }) {
  const text: Style = { fontFamily: MONT, fontWeight: 600, fontSize: pt(L.size), color: "#111", lineHeight: 1.2 };
  const size = L.size * theme.scale;
  const rowH = baseRow("letterhead", theme);
  return (
    <>
      {page.first && data.heading.trim() ? (
        <div style={abs({ ...text, fontWeight: 700, fontSize: pt(11), left: pt(22.5), top: pt(L.contentTop), width: pt(550), whiteSpace: "pre-wrap" })}>{data.heading}</div>
      ) : null}
      {page.first && data.body.trim() ? (
        <div
          style={abs({
            fontFamily: MONT,
            fontSize: pt(10),
            lineHeight: pt(L.bodyLine),
            color: "#111",
            left: pt(22.5),
            top: pt(L.contentTop + (data.heading.trim() ? L.headingGap : 0)),
            width: pt(550),
            whiteSpace: "pre-wrap",
          })}
        >
          {data.body}
        </div>
      ) : null}
      {page.rows.map((row, r) => {
        if (!row.item) return null;
        const line: Style = { ...text, fontSize: pt(size), color: theme.text, fontWeight: itemWeight(row.item, "letterhead", theme.boldAll) };
        const top = row.top + (rowH - size * 1.2) / 2 - (L.row - L.size * 1.2) / 2;
        return (
          <div key={r}>
            <div
              style={abs({
                ...line,
                left: pt(L.itemLeft),
                top: pt(top),
                width: pt(L.priceLeft - L.itemLeft - 12),
                lineHeight: pt(L.extraLine * theme.scale),
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere",
              })}
            >
              {row.item.quantity.trim() ? `${row.item.quantity.trim()} x ${row.item.description}` : row.item.description}
            </div>
            <div style={abs({ ...line, left: pt(L.priceLeft), top: pt(top), color: theme.accent })}>{formatMoneyPlain(itemAmount(row.item), data.currency)}</div>
          </div>
        );
      })}
      {page.last && data.items.length > 0 ? (
        <div
          style={abs({
            left: 0,
            width: pt(G.pageW),
            top: pt(page.rowsEnd + 16),
            textAlign: "center",
            fontFamily: MONT,
            fontWeight: 700,
            fontSize: pt(L.totalSize * theme.scale),
            letterSpacing: pt(2.2),
            lineHeight: 1.2,
          })}
        >
          <span style={{ color: L.red }}>TOTAL : </span>
          <span style={{ color: theme.total }}>{formatMoneyPlain(computeTotals(data).amountDue, data.currency)}</span>
        </div>
      ) : null}
    </>
  );
}

export function InvoicePage({ data, page, pageCount }: { data: InvoiceData; page: PagePlan; pageCount: number }) {
  const theme = themeOf(data);
  const cellSize = G.label.size * theme.scale;
  const stdRow = baseRow("standard", theme);
  return (
    <div
      className="invoice-page"
      style={{ position: "relative", width: pt(G.pageW), height: pt(G.pageH), background: "#fff", color: C.ink, overflow: "hidden" }}
    >
      {data.style === "letterhead" ? <LetterheadFrame data={data} /> : null}
      {data.style === "letterhead" ? <LetterheadBody data={data} page={page} theme={theme} /> : null}
      {data.style === "letterhead" ? null : page.first ? (
        <Header data={data} />
      ) : (
        <div style={abs({ left: pt(G.table.left), top: pt(18), fontFamily: MONT, fontSize: pt(7.5), color: "#666" })}>
          {`${data.title} ${data.invoiceNo}`.trim()} (continued)
        </div>
      )}
      {data.style === "letterhead" ? null : data.style === "simple" ? (
        <SimpleTableHeader top={page.tableTop} accent={theme.accent} />
      ) : (
        <TableHeader top={page.tableTop} accent={theme.accent} />
      )}
      {data.style === "simple" ? <SimpleBody data={data} page={page} theme={theme} /> : null}
      {data.style === "standard" && page.rows.map((row, r) => {
        const textTop = row.top + (stdRow - cellSize * 1.2) / 2;
        const cell: Style = {
          fontFamily: MONT,
          fontSize: pt(cellSize),
          lineHeight: 1.2,
          color: theme.text,
          fontWeight: row.item ? itemWeight(row.item, "standard", theme.boldAll) : 400,
        };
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
                    lineHeight: pt(G.table.extraLine * theme.scale),
                    whiteSpace: "pre-wrap",
                    overflowWrap: "anywhere",
                  })}
                >
                  {row.item.description}
                </div>
                <div style={abs({ ...cell, ...colBox(G.cols.qty), top: pt(textTop) })}>{formatQuantity(row.item.quantity)}</div>
                <div style={abs({ ...cell, ...colBox(G.cols.price), top: pt(textTop) })}>{priceCellFor(row.item, data.currency)}</div>
                <div style={abs({ ...cell, left: pt(G.amountLeft), top: pt(textTop) })}>{formatTotal(itemAmount(row.item), data.currency)}</div>
              </>
            ) : null}
          </div>
        );
      })}
      {data.style === "standard" && page.last ? <Footer data={data} top={page.rowsEnd} theme={theme} /> : null}
      {pageCount > 1 ? (
        <div style={abs({ right: pt(18), bottom: pt(data.style === "letterhead" ? 64 : 10), fontFamily: MONT, fontSize: pt(7), color: "#777" })}>
          {`Page ${page.index + 1} of ${pageCount}`}
        </div>
      ) : null}
    </div>
  );
}
