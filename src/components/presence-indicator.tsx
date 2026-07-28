"use client";

import { useEffect, useState } from "react";
import { getRealtimeSocket } from "@/lib/realtime-client";

export function PresenceIndicator({ userId, compact = false }: { userId: number; compact?: boolean }) {
  const [live, setLive] = useState(false);
  useEffect(() => {
    let cleanup = () => {};
    void getRealtimeSocket().then(async (socket) => {
      if (!socket) return;
      const subscribe = async () => {
        const response = await fetch("/api/realtime/token", { method: "POST", cache: "no-store" });
        if (!response.ok) return;
        const { token } = await response.json() as { token?: string };
        if (token) socket.emit("presence:subscribe", { token }, (result: { ok?: boolean; statuses?: { userId: number; live: boolean }[] }) => {
          const status = result.statuses?.find((item) => item.userId === userId);
          if (status) setLive(status.live);
        });
      };
      const update = (status: { userId: number; live: boolean }) => { if (status.userId === userId) setLive(status.live); };
      socket.on("presence:update", update);
      socket.on("connect", subscribe);
      await subscribe();
      cleanup = () => { socket.off("presence:update", update); socket.off("connect", subscribe); };
    });
    return () => cleanup();
  }, [userId]);
  return <span className={`presence-indicator ${live ? "live" : "offline"} ${compact ? "compact" : ""}`} title={live ? "Live" : "Offline"}><i aria-hidden="true" />{compact ? null : live ? "Live" : "Offline"}</span>;
}
