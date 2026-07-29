"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getRealtimeSocket } from "@/lib/realtime-client";

type NotificationItem = {
  id: string;
  type: string;
  title: string;
  message: string;
  url: string | null;
  conversationId: number | null;
  createdAt: string;
};

type NotificationPayload = {
  id: string;
  type: "CHAT_MESSAGE";
  title: string;
  preview: string;
  url: string;
  conversationId: number;
  createdAt: string;
};

function emitCounts(unreadCount: number, chatUnreadCount: number) {
  window.dispatchEvent(
    new CustomEvent("notifications:state", {
      detail: { unreadCount, chatUnreadCount }
    })
  );
}

function timeAgo(value: string) {
  const timestamp = new Date(value).getTime();

  if (!Number.isFinite(timestamp)) return "";

  const seconds = Math.max(
    0,
    Math.floor((Date.now() - timestamp) / 1000)
  );

  if (seconds < 60) return "Just now";

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric"
  }).format(new Date(timestamp));
}

function NotificationTime({ value }: { value: string }) {
  const [label, setLabel] = useState("");

  useEffect(() => {
    const update = () => setLabel(timeAgo(value));

    update();

    const timer = window.setInterval(update, 60_000);

    return () => window.clearInterval(timer);
  }, [value]);

  return <time dateTime={value}>{label}</time>;
}

export function RealtimeNotifications({
  initialNotifications,
  initialUnreadCount,
  initialChatUnreadCount,
  missingCount,
  unpaidInvoiceCount,
  isTrucker,
  missingUrl,
  missingMessage,
  unpaidInvoiceTotal
}: {
  initialNotifications: NotificationItem[];
  initialUnreadCount: number;
  initialChatUnreadCount: number;
  missingCount: number;
  unpaidInvoiceCount: number;
  isTrucker: boolean;
  missingUrl: string;
  missingMessage: string;
  unpaidInvoiceTotal: string;
}) {
  const router = useRouter();
  const detailsRef = useRef<HTMLDetailsElement>(null);

  const [notifications, setNotifications] =
    useState(initialNotifications);

  const [unreadCount, setUnreadCount] =
    useState(initialUnreadCount);

  const [chatUnreadCount, setChatUnreadCount] =
    useState(initialChatUnreadCount);

  const [toast, setToast] =
    useState<NotificationPayload | null>(null);

  const sync = async () => {
    const response = await fetch("/api/notifications", {
      cache: "no-store"
    });

    if (!response.ok) return;

    const data = await response.json() as {
      notifications: NotificationItem[];
      unreadCount: number;
      chatUnreadCount: number;
    };

    setNotifications(data.notifications);
    setUnreadCount(data.unreadCount);
    setChatUnreadCount(data.chatUnreadCount);
  };

  useEffect(() => {
    emitCounts(unreadCount, chatUnreadCount);
  }, [unreadCount, chatUnreadCount]);

  useEffect(() => {
    const handleState = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          unreadCount?: number;
          chatUnreadCount?: number;
        }>
      ).detail;

      if (typeof detail?.unreadCount === "number") {
        setUnreadCount(detail.unreadCount);
      }

      if (typeof detail?.chatUnreadCount === "number") {
        setChatUnreadCount(detail.chatUnreadCount);
      }
    };

    window.addEventListener("notifications:state", handleState);

    return () =>
      window.removeEventListener(
        "notifications:state",
        handleState
      );
  }, []);

  useEffect(() => {
    const closeOnOutsideClick = (event: PointerEvent) => {
      const details = detailsRef.current;

      if (
        details?.open &&
        !details.contains(event.target as Node)
      ) {
        details.open = false;
      }
    };

    const closeOnEscape = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        detailsRef.current
      ) {
        detailsRef.current.open = false;
      }
    };

    document.addEventListener(
      "pointerdown",
      closeOnOutsideClick
    );

    document.addEventListener(
      "keydown",
      closeOnEscape
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        closeOnOutsideClick
      );

      document.removeEventListener(
        "keydown",
        closeOnEscape
      );
    };
  }, []);

  useEffect(() => {
    let cleanup = () => {};

    void getRealtimeSocket().then((socket) => {
      if (!socket) return;

      const handleNotification = (
        incoming: NotificationPayload
      ) => {
        setNotifications((current) =>
          current.some((item) => item.id === incoming.id)
            ? current
            : [
                {
                  id: incoming.id,
                  type: incoming.type,
                  title: incoming.title,
                  message: incoming.preview,
                  url: incoming.url,
                  conversationId: incoming.conversationId,
                  createdAt: incoming.createdAt
                },
                ...current
              ].slice(0, 5)
        );

        setUnreadCount((current) => current + 1);
        setChatUnreadCount((current) => current + 1);
        setToast(incoming);

        if (
          document.visibilityState === "hidden" &&
          Notification.permission === "granted"
        ) {
          const browserNotification = new Notification(
            incoming.title,
            {
              body: "You have a new DispatchFlow chat notification."
            }
          );

          browserNotification.onclick = () => {
            window.focus();
            window.location.assign(incoming.url);
          };
        }
      };

      socket.on("notification:new", handleNotification);
      socket.on("connect", sync);

      cleanup = () => {
        socket.off(
          "notification:new",
          handleNotification
        );

        socket.off("connect", sync);
      };
    });

    return () => cleanup();
  }, []);

  const open = async (
    notification: NotificationItem
  ) => {
    const response = await fetch(
      "/api/notifications",
      {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          notificationId: notification.id
        })
      }
    );

    if (!response.ok) return;

    const data = await response.json() as {
      unreadCount: number;
      chatUnreadCount: number;
      url: string;
    };

    setNotifications((current) =>
      current.filter(
        (item) => item.id !== notification.id
      )
    );

    setUnreadCount(data.unreadCount);
    setChatUnreadCount(data.chatUnreadCount);

    if (detailsRef.current) {
      detailsRef.current.open = false;
    }

    router.push(data.url);
  };

  const markAllAsRead = async () => {
    const response = await fetch(
      "/api/notifications",
      {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          markAllRead: true
        })
      }
    );

    if (!response.ok) return;

    const data = await response.json() as {
      unreadCount: number;
      chatUnreadCount: number;
    };

    setNotifications([]);
    setUnreadCount(data.unreadCount);
    setChatUnreadCount(data.chatUnreadCount);
  };

  const totalBadge =
    unreadCount +
    (missingCount ? 1 : 0) +
    (unpaidInvoiceCount ? 1 : 0);

  return (
    <>
      <details
        className="notification-details"
        ref={detailsRef}
      >
        <summary
          className="notification-btn"
          aria-label={`Notifications${
            totalBadge
              ? `, ${totalBadge} unread`
              : ""
          }`}
          title="Notifications"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
            <path d="M10 21h4" />
          </svg>

          {totalBadge > 0 ? (
            <span className="notification-count">
              {totalBadge > 99 ? "99+" : totalBadge}
            </span>
          ) : null}
        </summary>

        <div className="card notification-menu">
          <div className="notification-menu-header">
            <div>
              <h3>Notifications</h3>

              <span>
                {unreadCount
                  ? `${unreadCount} unread`
                  : "You're all caught up"}
              </span>
            </div>

            {unreadCount > 0 ? (
              <button
                type="button"
                className="notification-mark-all"
                onClick={() =>
                  void markAllAsRead()
                }
              >
                Mark all as read
              </button>
            ) : null}
          </div>

          <div className="notification-list">
            {isTrucker && unpaidInvoiceCount ? (
              <Link
                className="modal-like required-alert payment-required-notification"
                href="/portal/payments?view=due"
              >
                <strong>Payment required</strong>

                <div className="text-muted text-small">
                  {unpaidInvoiceCount} unpaid invoice
                  {unpaidInvoiceCount === 1 ? "" : "s"}{" "}
                  totaling {unpaidInvoiceTotal}. Review
                  and pay now.
                </div>
              </Link>
            ) : null}

            {missingCount ? (
              <Link
                className="modal-like required-alert"
                href={missingUrl}
              >
                <strong>
                  Required documents missing
                </strong>

                <div className="text-muted text-small">
                  {missingMessage}
                </div>
              </Link>
            ) : null}

            {notifications.map((notification) => (
              <button
                type="button"
                className="conversation-link notification-row unread"
                key={notification.id}
                onClick={() =>
                  void open(notification)
                }
              >
                <span
                  className="notification-unread-dot"
                  aria-hidden="true"
                />

                <span className="notification-copy">
                  <strong>
                    {notification.title}
                  </strong>

                  <span>
                    {notification.message}
                  </span>

                  <NotificationTime
                    value={notification.createdAt}
                  />
                </span>
              </button>
            ))}

            {!notifications.length &&
            !missingCount &&
            !unpaidInvoiceCount ? (
              <div className="notification-empty">
                <strong>
                  No new notifications
                </strong>

                <span>
                  Updates about chats, loads,
                  documents, invoices and payments
                  will appear here.
                </span>
              </div>
            ) : null}
          </div>
        </div>
      </details>

      {toast ? (
        <button
          type="button"
          className="realtime-toast"
          onClick={() => {
            setToast(null);
            router.push(toast.url);
          }}
        >
          <strong>{toast.title}</strong>
          <span>{toast.preview}</span>
        </button>
      ) : null}
    </>
  );
}