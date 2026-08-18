import { headers } from "next/headers";
import { db } from "@/lib/db";
import { sha256 } from "@/lib/utils";

const WINDOW_MINUTES = 15;
const ACCOUNT_LIMIT = 5;
const IP_LIMIT = 20;

export type LoginAttemptKeys = {
  accountKey: string;
  ipKey: string;
};

export async function checkLoginRateLimit(
  identifier: string
): Promise<{ allowed: boolean; keys: LoginAttemptKeys }> {
  const requestHeaders = await headers();
  const forwardedFor = requestHeaders.get("x-forwarded-for");
  const ipAddress = (
    forwardedFor?.split(",")[0]?.trim() ||
    requestHeaders.get("x-real-ip") ||
    "unknown"
  ).slice(0, 128);

  const normalizedIdentifier = identifier.trim().toLowerCase();
  const keys = {
    accountKey: sha256(`account:${normalizedIdentifier}`),
    ipKey: sha256(`ip:${ipAddress}`)
  };

  const since = new Date(Date.now() - WINDOW_MINUTES * 60 * 1000);

  const [accountFailures, ipFailures] = await Promise.all([
    db.auditLog.count({
      where: {
        action: "LOGIN_FAILED",
        entityType: "AUTH_LOGIN_ACCOUNT",
        entityId: keys.accountKey,
        createdAt: { gte: since }
      }
    }),
    db.auditLog.count({
      where: {
        action: "LOGIN_FAILED",
        entityType: "AUTH_LOGIN_IP",
        entityId: keys.ipKey,
        createdAt: { gte: since }
      }
    })
  ]);

  return {
    allowed: accountFailures < ACCOUNT_LIMIT && ipFailures < IP_LIMIT,
    keys
  };
}

export async function recordFailedLogin(keys: LoginAttemptKeys) {
  await db.auditLog.createMany({
    data: [
      {
        action: "LOGIN_FAILED",
        entityType: "AUTH_LOGIN_ACCOUNT",
        entityId: keys.accountKey
      },
      {
        action: "LOGIN_FAILED",
        entityType: "AUTH_LOGIN_IP",
        entityId: keys.ipKey
      }
    ]
  });
}


export type SignupAttemptKeys = {
  emailKey: string;
  ipKey: string;
};

export async function checkSignupRateLimit(
  email: string
): Promise<{ allowed: boolean; keys: SignupAttemptKeys }> {
  const requestHeaders = await headers();
  const forwardedFor = requestHeaders.get("x-forwarded-for");
  const ipAddress = (
    forwardedFor?.split(",")[0]?.trim() ||
    requestHeaders.get("x-real-ip") ||
    "unknown"
  ).slice(0, 128);

  const keys = {
    emailKey: sha256(`signup-email:${email.trim().toLowerCase()}`),
    ipKey: sha256(`signup-ip:${ipAddress}`)
  };

  const since = new Date(Date.now() - 60 * 60 * 1000);

  const [emailAttempts, ipAttempts] = await Promise.all([
    db.auditLog.count({
      where: {
        action: "SIGNUP_ATTEMPT",
        entityType: "AUTH_SIGNUP_EMAIL",
        entityId: keys.emailKey,
        createdAt: { gte: since }
      }
    }),
    db.auditLog.count({
      where: {
        action: "SIGNUP_ATTEMPT",
        entityType: "AUTH_SIGNUP_IP",
        entityId: keys.ipKey,
        createdAt: { gte: since }
      }
    })
  ]);

  return {
    allowed: emailAttempts < 5 && ipAttempts < 10,
    keys
  };
}

export async function recordSignupAttempt(keys: SignupAttemptKeys) {
  await db.auditLog.createMany({
    data: [
      {
        action: "SIGNUP_ATTEMPT",
        entityType: "AUTH_SIGNUP_EMAIL",
        entityId: keys.emailKey
      },
      {
        action: "SIGNUP_ATTEMPT",
        entityType: "AUTH_SIGNUP_IP",
        entityId: keys.ipKey
      }
    ]
  });
}
