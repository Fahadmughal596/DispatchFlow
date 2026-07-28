import { createServer } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { Server } from "socket.io";
import { jwtVerify } from "jose";

const port = Number(process.env.PORT || 4001);

const issuer = "dispatchflow-app";
const audience = "dispatchflow-realtime";

const socketSecretValue = process.env.SOCKET_TOKEN_SECRET?.trim();

if (!socketSecretValue || socketSecretValue.length < 32) {
  console.error(
    "SOCKET_TOKEN_SECRET is missing or contains fewer than 32 characters."
  );
  process.exit(1);
}

const socketSecret = new TextEncoder().encode(socketSecretValue);

const internalSecretValue =
  process.env.REALTIME_INTERNAL_SECRET?.trim();

if (!internalSecretValue || internalSecretValue.length < 32) {
  console.error(
    "REALTIME_INTERNAL_SECRET is missing or contains fewer than 32 characters."
  );
  process.exit(1);
}

function secretsMatch(provided, expected) {
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);

  if (providedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(
    providedBuffer,
    expectedBuffer
  );
}

async function readJsonBody(request) {
  let raw = "";

  for await (const chunk of request) {
    raw += chunk.toString("utf8");

    if (raw.length > 1_000_000) {
      throw new Error("Payload too large.");
    }
  }

  return JSON.parse(raw || "{}");
}


const allowedRoles = new Set([
  "TRUCKER",
  "CONSULTANT_DISPATCHER",
  "SUPER_ADMIN"
]);

const allowedOrigins = (
  process.env.SOCKET_ALLOWED_ORIGINS ||
  process.env.APP_URL ||
  "http://127.0.0.1:3000"
)
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);

const httpServer = createServer(async (request, response) => {
  if (request.url === "/health") {
    response.writeHead(200, {
      "content-type": "application/json",
      "cache-control": "no-store"
    });

    response.end(
      JSON.stringify({
        ok: true,
        service: "dispatchflow-realtime",
        timestamp: new Date().toISOString()
      })
    );

    return;
  }


  if (
    request.method === "POST" &&
    request.url === "/internal/publish"
  ) {
    const secretHeader =
      request.headers["x-realtime-secret"];

    const providedSecret = Array.isArray(secretHeader)
      ? secretHeader[0]
      : secretHeader;

    if (
      !providedSecret ||
      !secretsMatch(
        providedSecret,
        internalSecretValue
      )
    ) {
      response.writeHead(401, {
        "content-type": "application/json",
        "cache-control": "no-store"
      });

      response.end(
        JSON.stringify({
          error: "Unauthorized"
        })
      );

      return;
    }

    try {
      const payload = await readJsonBody(request);

      if (payload?.kind === "notification") {
        const notifications = Array.isArray(payload?.notifications)
          ? payload.notifications.map((item) => ({
              id: String(item?.id || ""),
              userId: Number(item?.userId),
              type: String(item?.type || ""),
              title: String(item?.title || ""),
              preview: String(item?.preview || ""),
              url: String(item?.url || ""),
              conversationId: Number(item?.conversationId),
              createdAt: String(item?.createdAt || "")
            }))
          : [];
        const valid = notifications.length > 0 && notifications.length <= 100 && notifications.every((item) =>
          item.id.length > 0 && item.id.length <= 100 &&
          Number.isInteger(item.userId) && item.userId > 0 &&
          item.type === "CHAT_MESSAGE" && item.title.length > 0 && item.title.length <= 200 &&
          item.preview.length <= 300 && item.url.startsWith("/") &&
          Number.isInteger(item.conversationId) && item.conversationId > 0 &&
          !Number.isNaN(Date.parse(item.createdAt))
        );

        if (!valid) {
          response.writeHead(400, { "content-type": "application/json", "cache-control": "no-store" });
          response.end(JSON.stringify({ error: "Invalid notification payload." }));
          return;
        }

        for (const notification of notifications) {
          io.to(`user:${notification.userId}`).emit("notification:new", notification);
        }
        response.writeHead(202, { "content-type": "application/json", "cache-control": "no-store" });
        response.end(JSON.stringify({ ok: true, count: notifications.length }));
        return;
      }

      const conversationId = Number(
        payload?.conversationId
      );

      const incomingMessage = payload?.message;

      const message = {
        id: Number(incomingMessage?.id),
        body: String(incomingMessage?.body || ""),
        sentAt: String(incomingMessage?.sentAt || ""),
        senderId: Number(incomingMessage?.senderId),
        senderName: String(
          incomingMessage?.senderName || ""
        ),
        attachments: Array.isArray(
          incomingMessage?.attachments
        )
          ? incomingMessage.attachments
          : []
      };

      const valid =
        Number.isInteger(conversationId) &&
        conversationId > 0 &&
        Number.isInteger(message.id) &&
        message.id > 0 &&
        Number.isInteger(message.senderId) &&
        message.senderId > 0 &&
        message.body.length <= 5000 &&
        message.senderName.length > 0 &&
        message.senderName.length <= 200 &&
        !Number.isNaN(Date.parse(message.sentAt)) &&
        message.attachments.length <= 10;

      if (!valid) {
        response.writeHead(400, {
          "content-type": "application/json",
          "cache-control": "no-store"
        });

        response.end(
          JSON.stringify({
            error: "Invalid realtime payload."
          })
        );

        return;
      }

      io.to(
        `conversation:${conversationId}`
      ).emit(
        "chat:message",
        message
      );

      response.writeHead(202, {
        "content-type": "application/json",
        "cache-control": "no-store"
      });

      response.end(
        JSON.stringify({
          ok: true,
          conversationId
        })
      );
    } catch (error) {
      console.error(
        "[internal-publish]",
        error
      );

      response.writeHead(400, {
        "content-type": "application/json",
        "cache-control": "no-store"
      });

      response.end(
        JSON.stringify({
          error: "Invalid request."
        })
      );
    }

    return;
  }

  response.writeHead(404, {
    "content-type": "application/json"
  });

  response.end(
    JSON.stringify({
      error: "Not found"
    })
  );
});

const io = new Server(httpServer, {
  cors: {
    origin(origin, callback) {
      const normalizedOrigin = origin?.replace(/\/$/, "");

      if (!origin || allowedOrigins.includes(normalizedOrigin || "")) {
        callback(null, true);
        return;
      }

      callback(new Error("Origin not allowed"));
    },
    methods: ["GET", "POST"],
    credentials: true
  },
  transports: ["polling", "websocket"],
  pingInterval: 25000,
  pingTimeout: 20000
});

// Presence is intentionally process-local: it reflects authenticated live
// sockets only and does not persist or alter account/payment records.
const liveSocketsByUser = new Map();

function isUserLive(userId) {
  return (liveSocketsByUser.get(userId)?.size || 0) > 0;
}

function publishPresence(userId) {
  io.to(`presence-watcher:${userId}`).emit("presence:update", {
    userId,
    live: isUserLive(userId)
  });
}

io.use(async (socket, next) => {
  const token = socket.handshake.auth?.token;

  if (typeof token !== "string" || !token) {
    next(new Error("Unauthorized"));
    return;
  }

  try {
    const { payload } = await jwtVerify(token, socketSecret, {
      issuer,
      audience
    });

    const userId = Number(payload.sub);
    const role = String(payload.role || "");

    if (
      !Number.isInteger(userId) ||
      userId <= 0 ||
      !allowedRoles.has(role)
    ) {
      next(new Error("Unauthorized"));
      return;
    }

    socket.data.user = {
      id: userId,
      role
    };

    next();
  } catch {
    next(new Error("Unauthorized"));
  }
});

io.on("connection", (socket) => {
  const user = socket.data.user;

  const sockets = liveSocketsByUser.get(user.id) || new Set();
  const wasLive = sockets.size > 0;
  sockets.add(socket.id);
  liveSocketsByUser.set(user.id, sockets);
  if (!wasLive) publishPresence(user.id);

  socket.join(`user:${user.id}`);

  console.log(
    `[socket] connected user=${user.id} role=${user.role} socket=${socket.id}`
  );

  socket.emit("server:ready", {
    socketId: socket.id,
    userId: user.id
  });


  socket.on("conversation:join", async (data, acknowledge) => {
    const fail = (message) => {
      if (typeof acknowledge === "function") {
        acknowledge({
          ok: false,
          error: message
        });
      }
    };

    const token =
      typeof data?.token === "string"
        ? data.token
        : "";

    if (!token) {
      fail("Missing conversation token.");
      return;
    }

    try {
      const { payload } = await jwtVerify(
        token,
        socketSecret,
        {
          issuer,
          audience
        }
      );

      const conversationId = Number(
        payload.conversationId
      );

      const tokenUserId = Number(payload.sub);
      const tokenRole = String(payload.role || "");
      const purpose = String(payload.purpose || "");

      if (
        purpose !== "conversation-room" ||
        !Number.isInteger(conversationId) ||
        conversationId <= 0 ||
        tokenUserId !== user.id ||
        tokenRole !== user.role
      ) {
        fail("Unauthorized conversation.");
        return;
      }

      const roomName =
        `conversation:${conversationId}`;

      await socket.join(roomName);

      console.log(
        `[socket] user=${user.id} joined room=${roomName}`
      );

      if (typeof acknowledge === "function") {
        acknowledge({
          ok: true,
          conversationId
        });
      }
    } catch {
      fail(
        "Invalid or expired conversation token."
      );
    }
  });

  socket.on("presence:subscribe", async (data, acknowledge) => {
    const fail = (message) => {
      if (typeof acknowledge === "function") acknowledge({ ok: false, error: message });
    };
    const token = typeof data?.token === "string" ? data.token : "";
    if (!token) return fail("Missing presence token.");

    try {
      const { payload } = await jwtVerify(token, socketSecret, { issuer, audience });
      const targetUserIds = Array.isArray(payload.targetUserIds)
        ? payload.targetUserIds.map(Number).filter((id) => Number.isInteger(id) && id > 0)
        : [];
      if (payload.purpose !== "presence-subscription" || Number(payload.sub) !== user.id || !targetUserIds.length || targetUserIds.length > 1000) {
        return fail("Unauthorized presence subscription.");
      }
      for (const targetUserId of [...new Set(targetUserIds)]) {
        await socket.join(`presence-watcher:${targetUserId}`);
      }
      if (typeof acknowledge === "function") {
        acknowledge({ ok: true, statuses: targetUserIds.map((userId) => ({ userId, live: isUserLive(userId) })) });
      }
    } catch {
      fail("Invalid or expired presence token.");
    }
  });

  socket.on("conversation:leave", async (data, acknowledge) => {
    const conversationId = Number(
      data?.conversationId
    );

    if (
      !Number.isInteger(conversationId) ||
      conversationId <= 0
    ) {
      if (typeof acknowledge === "function") {
        acknowledge({
          ok: false,
          error: "Invalid conversation."
        });
      }

      return;
    }

    await socket.leave(
      `conversation:${conversationId}`
    );

    if (typeof acknowledge === "function") {
      acknowledge({
        ok: true,
        conversationId
      });
    }
  });

  socket.on("client:ping", (acknowledge) => {
    if (typeof acknowledge === "function") {
      acknowledge({
        ok: true,
        timestamp: new Date().toISOString()
      });
    }
  });

  socket.on("disconnect", (reason) => {
    const sockets = liveSocketsByUser.get(user.id);
    sockets?.delete(socket.id);
    if (!sockets?.size) {
      liveSocketsByUser.delete(user.id);
      publishPresence(user.id);
    }
    console.log(
      `[socket] disconnected user=${user.id} socket=${socket.id} reason=${reason}`
    );
  });
});

httpServer.listen(port, "0.0.0.0", () => {
  console.log(`DispatchFlow realtime server listening on port ${port}`);
  console.log(`Allowed origins: ${allowedOrigins.join(", ")}`);
});
