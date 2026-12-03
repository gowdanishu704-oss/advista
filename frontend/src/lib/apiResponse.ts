import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/serverSession";
import { resolveOrganizationIdForUser } from "@/lib/strategiesStore";

export interface ApiSuccessEnvelope<T = unknown> {
  success: true;
  data: T;
  message: string;
  requestId: string;
  [key: string]: unknown;
}

export interface ApiErrorEnvelope {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
  requestId: string;
}

export function generateRequestId(): string {
  return `req_${crypto.randomUUID()}`;
}

export function getRequestId(request?: Request): string {
  const headerId = request?.headers.get("x-request-id")?.trim();
  return headerId && headerId.length > 0 ? headerId : generateRequestId();
}

export function apiSuccess<T>(
  data: T,
  message = "Operation completed",
  status = 200,
  requestId?: string,
  extra?: Record<string, unknown>
): NextResponse<ApiSuccessEnvelope<T>> {
  const reqId = requestId || generateRequestId();
  const payload: ApiSuccessEnvelope<T> = {
    success: true,
    data,
    message,
    requestId: reqId,
    ...(extra ?? {}),
  };

  return NextResponse.json(payload, {
    status,
    headers: { "X-Request-Id": reqId },
  });
}

export function apiError(
  code: string,
  message: string,
  status = 400,
  requestId?: string,
  details?: unknown
): NextResponse<ApiErrorEnvelope> {
  const reqId = requestId || generateRequestId();
  const payload: ApiErrorEnvelope = {
    success: false,
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
    },
    requestId: reqId,
  };

  return NextResponse.json(payload, {
    status,
    headers: { "X-Request-Id": reqId },
  });
}

export function requireAuth(request: Request, requestId?: string) {
  const reqId = requestId || getRequestId(request);
  const session = getAuthenticatedSession(request);
  if (!session) {
    return {
      ok: false as const,
      requestId: reqId,
      response: apiError("UNAUTHORIZED", "Authentication required", 401, reqId),
    };
  }

  const organizationId = resolveOrganizationIdForUser(session.user.id);
  return {
    ok: true as const,
    requestId: reqId,
    session,
    user: session.user,
    organizationId,
  };
}

export function requireAdmin(request: Request, requestId?: string) {
  const auth = requireAuth(request, requestId);
  if (!auth.ok) return auth;

  const role = (auth.user.role || "").toLowerCase();
  if (role !== "admin" && role !== "owner") {
    return {
      ok: false as const,
      requestId: auth.requestId,
      response: apiError(
        "FORBIDDEN",
        "Administrator privileges are required for this endpoint",
        403,
        auth.requestId
      ),
    };
  }

  return auth;
}
