import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { getAuthorizedTransactionReceiptForUser } from "@/lib/walletStore";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildReceiptHtml(receipt: {
  receiptNumber: string;
  transactionId: string;
  issuedAt: string;
  amountFormatted: string;
  currency: string;
  status: string;
  description: string;
  paymentReference: string;
  providerOrderId: string;
  paymentMethod: string;
  accountHolderName: string;
  accountHolderEmail: string;
}): string {
  const formattedDate = new Date(receipt.issuedAt).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>ADVISTA Receipt ${escapeHtml(receipt.receiptNumber)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #F5F9FF; color: #101D42; margin: 0; padding: 32px 16px; }
    .card { max-width: 640px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E0E8F3; border-radius: 16px; padding: 32px; box-shadow: 0 8px 24px rgba(10,27,64,0.06); }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid #E0E8F3; padding-bottom: 20px; margin-bottom: 24px; }
    .brand { font-size: 18px; font-weight: 800; letter-spacing: 0.16em; color: #061B3D; }
    .sub { font-size: 11px; color: #536581; letter-spacing: 0.08em; margin-top: 2px; }
    .badge { background: #E3F6EC; color: #0B7A43; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; }
    .amount-box { background: #F5F9FF; border: 1px solid #E0E8F3; border-radius: 12px; padding: 18px 20px; margin-bottom: 24px; }
    .amount-label { font-size: 12px; color: #536581; font-weight: 600; }
    .amount-value { font-size: 28px; font-weight: 800; color: #061B3D; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    td { padding: 10px 0; border-bottom: 1px solid #EEF3FA; }
    td.label { color: #536581; width: 42%; }
    td.val { color: #101D42; font-weight: 600; text-align: right; word-break: break-all; }
    .footer { margin-top: 24px; font-size: 12px; color: #536581; text-align: center; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div>
        <div class="brand">ADVISTA</div>
        <div class="sub">POWERED BY TRIGGER10X • PAYMENT RECEIPT</div>
      </div>
      <span class="badge">${escapeHtml(receipt.status)}</span>
    </div>
    <div class="amount-box">
      <div class="amount-label">Amount Credited (${escapeHtml(receipt.currency)})</div>
      <div class="amount-value">${escapeHtml(receipt.amountFormatted)}</div>
    </div>
    <table>
      <tr><td class="label">Receipt Number</td><td class="val">${escapeHtml(receipt.receiptNumber)}</td></tr>
      <tr><td class="label">Transaction ID</td><td class="val">${escapeHtml(receipt.transactionId)}</td></tr>
      <tr><td class="label">Date &amp; Time</td><td class="val">${escapeHtml(formattedDate)}</td></tr>
      <tr><td class="label">Description</td><td class="val">${escapeHtml(receipt.description)}</td></tr>
      <tr><td class="label">Payment Method</td><td class="val">${escapeHtml(receipt.paymentMethod)}</td></tr>
      <tr><td class="label">Payment Reference</td><td class="val">${escapeHtml(receipt.paymentReference)}</td></tr>
      <tr><td class="label">Order ID</td><td class="val">${escapeHtml(receipt.providerOrderId)}</td></tr>
      <tr><td class="label">Account Holder</td><td class="val">${escapeHtml(receipt.accountHolderName)} (${escapeHtml(receipt.accountHolderEmail)})</td></tr>
    </table>
    <div class="footer">Issued from verified ADVISTA wallet ledger records.</div>
  </div>
</body>
</html>`;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sessionData = getAuthenticatedSession(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required to access payment receipts" } },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const transactionId = decodeURIComponent(id || "").trim();
    if (!transactionId) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Transaction ID is required" } },
        { status: 400 }
      );
    }

    const result = getAuthorizedTransactionReceiptForUser(
      sessionData.user.id,
      transactionId,
      { name: sessionData.user.name, email: sessionData.user.email }
    );

    if (!result.success) {
      return NextResponse.json(
        { error: { code: result.code, message: result.message } },
        { status: result.statusCode }
      );
    }

    const { searchParams } = new URL(request.url);
    if (searchParams.get("download") === "1" || searchParams.get("format") === "html") {
      const html = buildReceiptHtml(result.receipt);
      return new NextResponse(html, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Disposition": `attachment; filename="advista-receipt-${result.receipt.receiptNumber}.html"`,
          "Cache-Control": "no-store",
        },
      });
    }

    return NextResponse.json({
      success: true,
      receipt: result.receipt,
    });
  } catch (error) {
    console.error("GET /api/v1/wallet/transactions/[id]/receipt error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to retrieve transaction receipt" } },
      { status: 500 }
    );
  }
}
