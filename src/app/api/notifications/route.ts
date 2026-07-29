import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";

const CHAT_TYPE = "CHAT_MESSAGE";

async function countsFor(userId: number) {
  const [unreadCount, chatUnreadCount] = await Promise.all([
    db.notification.count({ where: { userId, readAt: null } }),
    db.notification.count({ where: { userId, readAt: null, type: CHAT_TYPE } })
  ]);
  return { unreadCount, chatUnreadCount };
}

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

  const [notifications, counts] = await Promise.all([
    db.notification.findMany({
      where: { userId: user.id, readAt: null },
      select: { id: true, type: true, title: true, message: true, url: true, conversationId: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 5
    }),
    countsFor(user.id)
  ]);
  return NextResponse.json({
    ...counts,
    notifications: notifications.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() }))
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

  const body = await request.json().catch(() => null) as {
  notificationId?: string;
  conversationId?: number;
  markAllRead?: boolean;
} | null;
  const now = new Date();
  if (body?.markAllRead === true) {
  await db.notification.updateMany({
    where: {
      userId: user.id,
      readAt: null
    },
    data: {
      readAt: now
    }
  });

  return NextResponse.json(await countsFor(user.id));
}

  if (body?.notificationId) {
    const notification = await db.notification.findFirst({ where: { id: body.notificationId, userId: user.id } });
    if (!notification) return NextResponse.json({ error: "Not found" }, { status: 404 });
    await db.notification.update({ where: { id: notification.id }, data: { readAt: now } });
    return NextResponse.json({ ...(await countsFor(user.id)), url: notification.url || "/" });
  }

  const conversationId = Number(body?.conversationId);
  if (!Number.isInteger(conversationId) || conversationId <= 0) {
    return NextResponse.json({ error: "Invalid conversation." }, { status: 400 });
  }
  const conversation = await db.conversation.findUnique({ where: { id: conversationId }, include: { trucker: true } });
  const allowed = conversation && (user.role === "SUPER_ADMIN" ||
    (user.role === "TRUCKER" && conversation.trucker.userId === user.id) ||
    (user.role === "CONSULTANT_DISPATCHER" && conversation.consultantId === user.id));
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await db.$transaction(async (tx) => {
    await tx.notification.updateMany({
      where: { userId: user.id, type: CHAT_TYPE, conversationId, readAt: null },
      data: { readAt: now }
    });
    if (user.role !== "SUPER_ADMIN") {
      await tx.message.updateMany({ where: { conversationId, senderId: { not: user.id }, readAt: null }, data: { readAt: now } });
    }
  });
  return NextResponse.json(await countsFor(user.id));
}
