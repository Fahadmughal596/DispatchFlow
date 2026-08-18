"use server";

import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  createSession,
  destinationForUser,
  destroySession,
  redirectAuthenticated
} from "@/lib/auth";
import { assignRoundRobin } from "@/lib/assignment";
import { ensureRequiredDocumentRequests } from "@/lib/required-documents";
import { audit } from "@/lib/audit";
import {
  checkLoginRateLimit,
  checkSignupRateLimit,
  recordFailedLogin,
  recordSignupAttempt
} from "@/lib/auth-rate-limit";

const loginSchema = z.object({
  identifier: z.string().trim().min(1),
  password: z.string().min(1)
});

const signupSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must contain at least 3 characters.")
    .max(24, "Username cannot exceed 24 characters.")
    .regex(
      /^[a-zA-Z0-9._-]+$/,
      "Username may only contain letters, numbers, dots, dashes and underscores."
    ),
  email: z.string().email(),
  password: z
    .string()
    .min(10, "Password must contain at least 10 characters.")
    .max(100)
    .regex(/[A-Z]/, "Password must include an uppercase letter.")
    .regex(/[a-z]/, "Password must include a lowercase letter.")
    .regex(/[0-9]/, "Password must include a number."),
  passwordConfirmation: z.string().min(10).max(100),
  termsAccepted: z.literal("on", {
    message: "You must accept the Terms & Conditions."
  }),
  privacyAccepted: z.literal("on", {
    message: "You must accept the Privacy Policy."
  }),
  dispatchServiceAgreementAccepted: z.literal("on", {
    message: "You must accept the Dispatch Service Agreement to create a trucker account."
  })
}).refine((data) => data.password === data.passwordConfirmation, {
  message: "Passwords do not match.",
  path: ["passwordConfirmation"]
});

function provisionalName(email: string) {
  const local = email.split("@")[0] || "New Trucker";
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ") || "New Trucker";
}

async function signupAcceptanceEvidence() {
  const requestHeaders = await headers();
  // Next.js exposes these only from the request. The deployment proxy is the
  // trusted source that supplies forwarding headers in production.
  const forwardedFor = requestHeaders.get("x-forwarded-for");
  const ipAddress = forwardedFor?.split(",")[0]?.trim()
    || requestHeaders.get("x-real-ip")
    || undefined;

  return {
    ipAddress,
    userAgent: requestHeaders.get("user-agent") || undefined
  };
}

export async function loginAction(formData: FormData) {
  await redirectAuthenticated();
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/login?error=Enter+a+valid+email+and+password.");

  const identifier = parsed.data.identifier.toLowerCase();

  const loginAttempt = await checkLoginRateLimit(identifier);
  if (!loginAttempt.allowed) {
    redirect("/login?error=Too+many+login+attempts.+Please+try+again+in+15+minutes.");
  }

  const user = await db.user.findFirst({
    where: {
      OR: [
        { email: identifier },
        { username: identifier }
      ]
    },
    include: { truckerProfile: true, consultantProfile: true }
  });

  if (
    !user ||
    user.status !== "ACTIVE" ||
    !user.passwordHash ||
    !(await bcrypt.compare(parsed.data.password, user.passwordHash))
  ) {
    await recordFailedLogin(loginAttempt.keys);
    redirect("/login?error=Incorrect+username,+email+or+password.");
  }

  await db.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() }
  });
  await createSession(user.id);
  redirect(destinationForUser(user));
}

export async function signupAction(formData: FormData) {
  await redirectAuthenticated();
  const parsed = signupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message || "Complete the email signup form.";
    redirect(`/signup?error=${encodeURIComponent(message)}`);
  }

  const email = parsed.data.email.toLowerCase();
  const username = parsed.data.username.toLowerCase();

  const signupAttempt = await checkSignupRateLimit(email);
  if (!signupAttempt.allowed) {
    redirect("/signup?error=Too+many+signup+attempts.+Please+try+again+later.");
  }
  await recordSignupAttempt(signupAttempt.keys);

  const existingEmail = await db.user.findUnique({
    where: { email }
  });

  if (existingEmail) {
    redirect("/signup?error=Unable+to+create+an+account+with+these+details.");
  }

  const existingUsername = await db.user.findUnique({
    where: { username }
  });

  if (existingUsername) {
    redirect("/signup?error=Unable+to+create+an+account+with+these+details.");
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const acceptanceEvidence = await signupAcceptanceEvidence();
  const acceptedAt = new Date();

  const result = await db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        role: "TRUCKER",
        name: parsed.data.username.trim(),
        username,
        email,
        passwordHash,
        authProvider: "EMAIL"
      }
    });
    const trucker = await tx.truckerProfile.create({
      data: { userId: user.id }
    });
    await tx.agreementAcceptance.create({
      data: {
        userId: user.id,
        agreementType: "DISPATCH_SERVICE",
        version: "1.0",
        acceptedAt,
        ipAddress: acceptanceEvidence.ipAddress,
        userAgent: acceptanceEvidence.userAgent,
        acceptanceCode: `DSA-${randomUUID()}`
      }
    });
    const lead = await tx.lead.create({
      data: {
        truckerId: trucker.id,
        source: "EMAIL_SIGNUP",
        currentStatus: "LEAD_SIGNED_UP"
      }
    });
    await tx.leadStatusHistory.create({
      data: {
        leadId: lead.id,
        status: "LEAD_SIGNED_UP",
        changedBy: user.id,
        note: "Created from email signup."
      }
    });
    return { user, trucker };
  });

  await assignRoundRobin(result.trucker.id, result.user.id);
  await ensureRequiredDocumentRequests(result.trucker.id, result.user.id);
  await audit(result.user.id, "TRUCKER_SIGNED_UP", "User", result.user.id);
  await createSession(result.user.id);
  redirect("/portal/dashboard");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login?message=You+have+been+signed+out.");
}
