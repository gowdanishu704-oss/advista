import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { addLeadNoteForUser, maskPhoneNumber } from "@/lib/leadsStore";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sessionData = getAuthenticatedSession(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }

    if (sessionData.user.role === "viewer") {
      return NextResponse.json(
        { error: { code: "FORBIDDEN", message: "Viewer accounts cannot add lead notes" } },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const content = typeof body?.content === "string" ? body.content.trim() : "";

    if (!content) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Note content cannot be empty" } },
        { status: 400 }
      );
    }

    if (content.length > 2000) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Note must be 2000 characters or fewer" } },
        { status: 400 }
      );
    }

    const result = addLeadNoteForUser(
      sessionData.user.id,
      id,
      sessionData.user.name,
      content
    );

    if (!result) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "Lead not found or access denied" } },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Follow-up note saved",
        note: result.note,
        lead: {
          ...result.lead,
          maskedPhone: maskPhoneNumber(result.lead.phone),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/v1/leads/[id]/notes error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to save note" } },
      { status: 500 }
    );
  }
}
