import { NextResponse } from "next/server";
import { currentUser, sameOrigin } from "@/lib/invoice/auth";
import { pdfFileName, sanitizeInvoice } from "@/lib/invoice/model";
import { renderInvoicePdf } from "@/lib/invoice/pdf";
import { pdfToImage } from "@/lib/invoice/image";
import { recordInvoiceNo } from "@/lib/invoice/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_BODY = 256 * 1024;
const noStore = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: noStore });
}

export async function POST(request: Request) {
  if (!(await sameOrigin())) return fail("This request was blocked.", 403);
  const user = await currentUser();
  if (!user) return fail("Please sign in again.", 401);

  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_BODY) return fail("This invoice is too large.", 413);
  const text = await request.text();
  if (text.length > MAX_BODY) return fail("This invoice is too large.", 413);

  let body: { format?: unknown; invoice?: unknown };
  try {
    body = JSON.parse(text);
  } catch {
    return fail("The invoice could not be read.", 400);
  }
  const format = body.format === "png" || body.format === "jpeg" ? body.format : "pdf";
  const data = sanitizeInvoice(body.invoice);

  try {
    const pdf = await renderInvoicePdf(data);
    const file = format === "pdf" ? pdf : await pdfToImage(pdf, format, { trimBottom: data.style === "standard" });
    // Remember the number so the next invoice is offered the one after it.
    await recordInvoiceNo(data.invoiceNo).catch(() => undefined);
    const name = pdfFileName(data.invoiceNo).replace(/\.pdf$/, format === "pdf" ? ".pdf" : format === "png" ? ".png" : ".jpg");
    return new Response(new Uint8Array(file), {
      status: 200,
      headers: {
        ...noStore,
        "Content-Type": format === "pdf" ? "application/pdf" : format === "png" ? "image/png" : "image/jpeg",
        "Content-Disposition": `attachment; filename="${name}"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("invoice export failed", error instanceof Error ? error.message : "unknown error");
    return fail("The file could not be made. Please try again.", 500);
  }
}
