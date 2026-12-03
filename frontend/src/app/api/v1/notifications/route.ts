import { NextResponse } from "next/server";
import { validateSession, AUTH_COOKIE_NAME } from "@/lib/authStore";
import {
  getInAppNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from "@/lib/notificationsStore";

function getSessionUser(request: Request) {
  let token: string | undefined;

  const cookieHeader = request.headers.get("cookie");
  if (cookieHeader) {
    const match = cookieHeader.match(new RegExp(`(?:^|; )${AUTH_COOKIE_NAME}=([^;]*)`));
    if (match) {
      token = match[1];
    }
  }

  if (!token) {
    const authHeader = request.headers.get("authorization");
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7);
    }
  }

  if (!token) return null;
  return validateSession(token);
}

export async function GET(request: Request) {
  try {
    const sessionData = getSessionUser(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }

    const notifications = getInAppNotifications(sessionData.user.id);
    const unreadCount = notifications.filter((n) => !n.isRead).length;

    return NextResponse.json({
      success: true,
      notifications,
      unreadCount,
    });
  } catch (error) {
    console.error("GET notifications error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to retrieve notifications" } },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const sessionData = getSessionUser(request);
    if (!sessionData) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { id, all } = body;

    if (all) {
      markAllNotificationsAsRead(sessionData.user.id);
    } else if (id) {
      markNotificationAsRead(sessionData.user.id, id);
    }

    const notifications = getInAppNotifications(sessionData.user.id);
    const unreadCount = notifications.filter((n) => !n.isRead).length;

    return NextResponse.json({
      success: true,
      unreadCount,
      notifications,
    });
  } catch (error) {
    console.error("POST notifications read error:", error);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Failed to update notification state" } },
      { status: 500 }
    );
  }
}
