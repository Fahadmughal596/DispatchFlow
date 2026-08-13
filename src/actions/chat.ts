"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { saveDocumentFile } from "@/lib/files";
import { validateContactMade } from "@/lib/lead-status";
import { audit } from "@/lib/audit";
import { publishRealtimeMessage, publishRealtimeNotifications } from "@/lib/realtime-publisher";

function notificationPreview(body: string, hasAttachment: boolean) {
  if (hasAttachment && !body) return "sent an attachment.";
  const safeBody = body.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
  return safeBody ? safeBody.slice(0, 100) : "sent an attachment.";
}

export async function sendMessageAction(formData: FormData) {
  const user = await requireUser();
  const conversationId = Number(formData.get("conversationId"));
  const body = String(formData.get("body") || "").trim();
  const attachment = formData.get("attachment");
  const hasAttachment = attachment instanceof File && attachment.size > 0;

  if (!Number.isInteger(conversationId) || body.length > 5000 || (!body && !hasAttachment)) return;

  const conversation = await db.conversation.findUnique({
    where: { id: conversationId },
    include: { trucker: true }
  });
  if (!conversation) return;

  const allowed =
    (user.role === "TRUCKER" && conversation.trucker.userId === user.id) ||
    (user.role === "CONSULTANT_DISPATCHER" && conversation.consultantId === user.id);
  if (!allowed) return;

  let savedAttachment:
    | { storagePath: string; originalName: string; mimeType: string; sizeBytes: number }
    | null = null;

  if (hasAttachment) {
    savedAttachment = await saveDocumentFile(
      attachment,
      `chat-attachments/${conversationId}`
    );
  }

  const administrators = await db.user.findMany({
    where: { role: "SUPER_ADMIN", status: "ACTIVE", id: { not: user.id } },
    select: { id: true, role: true }
  });
  const directRecipient = user.role === "TRUCKER"
    ? { id: conversation.consultantId, role: "CONSULTANT_DISPATCHER" as const }
    : { id: conversation.trucker.userId, role: "TRUCKER" as const };
  const recipients = [directRecipient, ...administrators]
    .filter((recipient, index, all) => recipient.id !== user.id && all.findIndex((item) => item.id === recipient.id) === index);
  const preview = notificationPreview(body, hasAttachment);

  const { message, notifications } = await db.$transaction(async (tx) => {
    const createdMessage = await tx.message.create({
      data: {
        conversationId,
        senderId: user.id,
        body,
        attachments: savedAttachment ? {
          create: {
            uploadedById: user.id,
            kind: savedAttachment.mimeType.startsWith("image/") ? "IMAGE" : "DOCUMENT",
            originalName: savedAttachment.originalName,
            storagePath: savedAttachment.storagePath,
            mimeType: savedAttachment.mimeType,
            sizeBytes: savedAttachment.sizeBytes
          }
        } : undefined
      },
      include: { sender: { select: { name: true } }, attachments: true }
    });
    await tx.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: new Date() } });
    const createdNotifications = await Promise.all(recipients.map((recipient) => tx.notification.create({
      data: {
        userId: recipient.id,
        type: "CHAT_MESSAGE",
        title: hasAttachment ? "New chat attachment" : "New portal message",
        message: `${user.name}: ${preview}`,
        conversationId,
        messageId: createdMessage.id,
        url: recipient.role === "TRUCKER"
          ? "/portal/chat"
          : recipient.role === "CONSULTANT_DISPATCHER"
            ? `/consultant/chat?conversation=${conversationId}`
            : `/super-admin/chats?conversation=${conversationId}`
      }
    })));
    return { message: createdMessage, notifications: createdNotifications };
  });

  await publishRealtimeMessage(
    conversationId,
    {
      id: message.id,
      body: message.body,
      sentAt: message.sentAt.toISOString(),
      senderId: message.senderId,
      senderName: message.sender.name,
      attachments: message.attachments.map((item) => ({
        id: item.id,
        kind: item.kind,
        originalName: item.originalName,
        mimeType: item.mimeType,
        sizeBytes: item.sizeBytes,
        url: `/api/chat-attachments/${item.id}`
      }))
    }
  );
  await publishRealtimeNotifications(notifications.map((notification) => ({
    id: notification.id,
    userId: notification.userId,
    type: "CHAT_MESSAGE" as const,
    title: notification.title,
    preview: notification.message,
    url: notification.url || "/",
    conversationId,
    createdAt: notification.createdAt.toISOString()
  })));

  await validateContactMade(conversationId, user.id);
  await audit(user.id, hasAttachment ? "CHAT_ATTACHMENT_SENT" : "CHAT_MESSAGE_SENT", "Message", message.id);
  revalidatePath(user.role === "TRUCKER" ? "/portal/chat" : "/consultant/chat");
}
