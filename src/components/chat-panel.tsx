"use client";

import { useEffect, useRef, useState } from "react";
import { sendMessageAction } from "@/actions/chat";
import { getRealtimeSocket } from "@/lib/realtime-client";

type ChatAttachment = {
  id: number;
  kind: "IMAGE" | "DOCUMENT";
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
};

type ChatMessage = {
  id: number;
  body: string;
  sentAt: string;
  senderId: number;
  senderName: string;
  attachments: ChatAttachment[];
};

export function ChatPanel({
  conversationId,
  currentUserId,
  initialMessages,
  otherName,
  readOnly = false
}: {
  conversationId: number;
  currentUserId: number;
  initialMessages: ChatMessage[];
  otherName: string;
  readOnly?: boolean;
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [sending, setSending] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scroll = () => {
      if (box.current) box.current.scrollTop = box.current.scrollHeight;
    };
    scroll();

    const refresh = async () => {
      const response = await fetch(`/api/chat/${conversationId}`, { cache: "no-store" });
      if (!response.ok) return;
      const next = (await response.json()) as ChatMessage[];
      setMessages(next);
      window.setTimeout(scroll, 30);
    };
    const markRead = async () => {
      const response = await fetch("/api/notifications", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ conversationId }) });
      if (!response.ok) return;
      const counts = await response.json() as { unreadCount: number; chatUnreadCount: number };
      window.dispatchEvent(new CustomEvent("notifications:state", { detail: counts }));
    };
    void markRead();
    const timer = window.setInterval(() => { void refresh(); }, 3000);
    let cleanup = () => {};
    void getRealtimeSocket().then(async (socket) => {
      if (!socket) return;
      const join = async () => {
        const response = await fetch(`/api/realtime/conversation-token?conversationId=${conversationId}`, { cache: "no-store" });
        if (!response.ok) return;
        const { token } = await response.json() as { token?: string };
        if (token) socket.emit("conversation:join", { token });
      };
      const handleMessage = (message: ChatMessage) => {
        setMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message]);
        window.setTimeout(scroll, 30);
      };
      socket.on("chat:message", handleMessage);
      socket.on("connect", join);
      await join();
      cleanup = () => { socket.emit("conversation:leave", { conversationId }); socket.off("chat:message", handleMessage); socket.off("connect", join); };
    });

    return () => { window.clearInterval(timer); cleanup(); };
  }, [conversationId]);

  return (
    <div className="chat-box">
      <div className="chat-head">
        <div>
          <strong>{otherName}</strong>
          <div className="text-small text-muted">Chat with picture and document attachments</div>
        </div>
        {readOnly ? <span className="badge badge-orange">Audit only</span> : null}
      </div>

      <div className="messages" ref={box}>
        {messages.map((message) => (
          <div className={`message-row ${message.senderId === currentUserId ? "mine" : ""}`} key={message.id}>
            <div className="message-bubble">
              {message.body ? <div>{message.body}</div> : null}
              {message.attachments.map((attachment) => (
                <div className="chat-attachment" key={attachment.id}>
                  {attachment.kind === "IMAGE" ? (
                    <a href={attachment.url} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={attachment.url} alt={attachment.originalName} />
                    </a>
                  ) : null}
                  <a className="attachment-link" href={attachment.url} target="_blank" rel="noreferrer">
                    {attachment.originalName}
                  </a>
                </div>
              ))}
              <div className="message-meta">
                {message.senderName} � {new Intl.DateTimeFormat("en-US", {
                  timeZone: "America/New_York",
                  month: "2-digit",
                  day: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: true
                }).format(new Date(message.sentAt))}
              </div>
            </div>
          </div>
        ))}
        {!messages.length ? <div className="empty">No messages yet.</div> : null}
      </div>

      {!readOnly ? (
        <form
          className="chat-form chat-form-attachment"
          action={async (formData) => {
            setSending(true);
            try {
              await sendMessageAction(formData);
              const form = document.getElementById(`chat-form-${conversationId}`) as HTMLFormElement | null;
              form?.reset();
            } finally {
              setSending(false);
            }
          }}
          id={`chat-form-${conversationId}`}
         
        >
          <input type="hidden" name="conversationId" value={conversationId} />
          <textarea name="body" placeholder="Write a message..." maxLength={5000} />
          <label className="attachment-picker">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21.4 11.6-8.9 8.9a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5" /></svg>
            <input name="attachment" type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp" />
          </label>
          <button className="btn btn-primary" disabled={sending}>{sending ? "Sending..." : "Send"}</button>
        </form>
      ) : null}
    </div>
  );
}
