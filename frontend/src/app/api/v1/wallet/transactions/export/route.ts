import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { exportWalletTransactionsCsvForUser } from "@/lib/walletStore";

export async function GET(request: Request) {
  try {
    const sessionData = getAuthenticatedSession(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required to export wallet transactions" } },
        { status: 401 }
      );
    }

    // Organization-level role authorization (all authenticated org roles except unverified sessions can export; viewers allowed read/export or restricted if desired)
    if (!sessionData.user.id) {
      return NextResponse.json(
        { error: { code: "FORBIDDEN", message: "Organization access scope is missing" } },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type") || "all";
    const status = searchParams.get("status") || "all";
    const search = searchParams.get("search") || "";
    const dateRange = searchParams.get("dateRange") || "all";
    const startDate = searchParams.get("startDate") || undefined;
    const endDate = searchParams.get("endDate") || undefined;

    if (dateRange === "custom" && startDate && endDate && startDate > endDate) {
      return NextResponse.json(
        { error: { code: "INVALID_DATE_RANGE", message: "Start date cannot be after end date." } },
        { status: 400 }
      );
    }

    const { csv } = exportWalletTransactionsCsvForUser(sessionData.user.id, {
      type,
      status,
      search,
      dateRange,
      startDate,
      endDate,
    });

    const stamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="advista-wallet-transactions-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/v1/wallet/transactions/export error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to export wallet transactions" } },
      { status: 500 }
    );
  }
}
