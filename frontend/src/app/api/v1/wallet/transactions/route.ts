import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { getWalletTransactionsForUser } from "@/lib/walletStore";

export async function GET(request: Request) {
  try {
    const sessionData = getAuthenticatedSession(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required to view wallet transactions" } },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type") || "all";
    const status = searchParams.get("status") || "all";
    const search = searchParams.get("search") || "";
    const dateRange = searchParams.get("dateRange") || "all";
    const startDate = searchParams.get("startDate") || undefined;
    const endDate = searchParams.get("endDate") || undefined;
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const pageSize = Math.max(1, Math.min(50, parseInt(searchParams.get("pageSize") || "5", 10) || 5));

    if (dateRange === "custom" && startDate && endDate && startDate > endDate) {
      return NextResponse.json(
        { error: { code: "INVALID_DATE_RANGE", message: "Start date cannot be after end date." } },
        { status: 400 }
      );
    }

    const result = getWalletTransactionsForUser(sessionData.user.id, {
      type,
      status,
      search,
      dateRange,
      startDate,
      endDate,
      page,
      pageSize,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("GET /api/v1/wallet/transactions error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to retrieve wallet transactions" } },
      { status: 500 }
    );
  }
}
