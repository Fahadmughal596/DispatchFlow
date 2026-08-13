-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "public"."AttachmentKind" AS ENUM ('IMAGE', 'DOCUMENT');

-- CreateEnum
CREATE TYPE "public"."BillingMethod" AS ENUM ('FIXED', 'PERCENTAGE');

-- CreateEnum
CREATE TYPE "public"."DocumentStatus" AS ENUM ('REQUESTED', 'UPLOADED', 'APPROVED', 'REJECTED', 'REPLACEMENT_REQUESTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "public"."InvoiceStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'SENT', 'VIEWED', 'UNPAID', 'PAID', 'OVERDUE', 'CANCELLED', 'REFUNDED', 'DISPUTED');

-- CreateEnum
CREATE TYPE "public"."LeadStatus" AS ENUM ('LEAD_SIGNED_UP', 'LEAD_ASSIGNED', 'CONTACT_MADE', 'CONTRACT_MADE', 'PENDING_INVOICE', 'INVOICE_SENT', 'INVOICE_PAID');

-- CreateEnum
CREATE TYPE "public"."LoadStatus" AS ENUM ('DRAFT', 'OFFERED', 'ASSIGNED', 'BOOKED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'DROPPED_OFF', 'DOCS_PENDING', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "public"."PaymentStatus" AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED', 'REFUNDED', 'DISPUTED');

-- CreateEnum
CREATE TYPE "public"."Role" AS ENUM ('TRUCKER', 'CONSULTANT_DISPATCHER', 'SUPER_ADMIN');

-- CreateEnum
CREATE TYPE "public"."TruckerStatus" AS ENUM ('LEAD', 'ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "public"."UserStatus" AS ENUM ('ACTIVE', 'PAUSED', 'DISABLED');

-- CreateTable
CREATE TABLE "public"."Agreement" (
    "id" SERIAL NOT NULL,
    "truckerId" INTEGER NOT NULL,
    "invoiceId" INTEGER NOT NULL,
    "version" TEXT NOT NULL DEFAULT '1.0',
    "signerName" TEXT NOT NULL,
    "acceptanceCode" TEXT NOT NULL,
    "signedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ipAddress" TEXT,
    "deviceInfo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Agreement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."AppSetting" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AppSetting_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "public"."AuditLog" (
    "id" SERIAL NOT NULL,
    "actorId" INTEGER,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "oldValue" JSONB,
    "newValue" JSONB,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ConsultantProfile" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "bio" TEXT,
    "specialty" TEXT,
    "phone" TEXT,
    "serviceDuration" TEXT,
    "initialLoadCount" INTEGER NOT NULL DEFAULT 0,
    "workingHours" TEXT,
    "timeZone" TEXT,
    "isPaused" BOOLEAN NOT NULL DEFAULT false,
    "priorityWeight" INTEGER NOT NULL DEFAULT 1,
    "maxLeadCap" INTEGER NOT NULL DEFAULT 100,
    "sequencePosition" INTEGER NOT NULL DEFAULT 0,
    "commissionRateBps" INTEGER NOT NULL DEFAULT 500,
    "profileCompletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConsultantProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Conversation" (
    "id" SERIAL NOT NULL,
    "truckerId" INTEGER NOT NULL,
    "consultantId" INTEGER NOT NULL,
    "lastMessageAt" TIMESTAMP(3),
    "twoSidedContactValidated" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Document" (
    "id" SERIAL NOT NULL,
    "truckerId" INTEGER NOT NULL,
    "documentRequestId" INTEGER,
    "relatedLoadId" INTEGER,
    "type" TEXT NOT NULL,
    "documentTitle" TEXT,
    "documentNumber" TEXT,
    "issuingAuthority" TEXT,
    "issueDate" TIMESTAMP(3),
    "originalName" TEXT NOT NULL,
    "storagePath" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "status" "public"."DocumentStatus" NOT NULL DEFAULT 'UPLOADED',
    "uploadedById" INTEGER NOT NULL,
    "reviewedById" INTEGER,
    "reviewNotes" TEXT,
    "expiresAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."DocumentRequest" (
    "id" SERIAL NOT NULL,
    "truckerId" INTEGER NOT NULL,
    "requestedBy" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "instructions" TEXT,
    "dueDate" TIMESTAMP(3),
    "status" "public"."DocumentStatus" NOT NULL DEFAULT 'REQUESTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocumentRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."EquipmentCategory" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "commissionBps" INTEGER NOT NULL DEFAULT 500,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EquipmentCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Invoice" (
    "id" SERIAL NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "truckerId" INTEGER NOT NULL,
    "consultantId" INTEGER NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "description" TEXT NOT NULL,
    "notes" TEXT,
    "status" "public"."InvoiceStatus" NOT NULL DEFAULT 'DRAFT',
    "invoiceDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueDate" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "viewedAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "isFirstInvoice" BOOLEAN NOT NULL DEFAULT false,
    "agingStartsAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."InvoiceItem" (
    "id" SERIAL NOT NULL,
    "invoiceId" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unitCents" INTEGER NOT NULL,
    "totalCents" INTEGER NOT NULL,

    CONSTRAINT "InvoiceItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Lead" (
    "id" SERIAL NOT NULL,
    "truckerId" INTEGER NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'PUBLIC_SIGNUP',
    "signupAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assignedToId" INTEGER,
    "assignedAt" TIMESTAMP(3),
    "assignmentMethod" TEXT,
    "sequencePosition" INTEGER,
    "currentStatus" "public"."LeadStatus" NOT NULL DEFAULT 'LEAD_SIGNED_UP',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."LeadStatusHistory" (
    "id" SERIAL NOT NULL,
    "leadId" INTEGER NOT NULL,
    "status" "public"."LeadStatus" NOT NULL,
    "changedBy" INTEGER,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeadStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Load" (
    "id" SERIAL NOT NULL,
    "truckerId" INTEGER NOT NULL,
    "consultantId" INTEGER NOT NULL,
    "loadRef" TEXT NOT NULL,
    "pickupLocation" TEXT NOT NULL,
    "pickupAt" TIMESTAMP(3),
    "deliveryLocation" TEXT NOT NULL,
    "deliveryAt" TIMESTAMP(3),
    "rateCents" INTEGER NOT NULL,
    "broker" TEXT,
    "status" "public"."LoadStatus" NOT NULL DEFAULT 'DRAFT',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Load_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."LoadDocument" (
    "id" SERIAL NOT NULL,
    "loadId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "storagePath" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "uploadedById" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoadDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Message" (
    "id" SERIAL NOT NULL,
    "conversationId" INTEGER NOT NULL,
    "senderId" INTEGER NOT NULL,
    "body" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMP(3),

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."MessageAttachment" (
    "id" SERIAL NOT NULL,
    "messageId" INTEGER NOT NULL,
    "uploadedById" INTEGER NOT NULL,
    "kind" "public"."AttachmentKind" NOT NULL,
    "originalName" TEXT NOT NULL,
    "storagePath" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MessageAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Notification" (
    "id" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "url" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Payment" (
    "id" SERIAL NOT NULL,
    "invoiceId" INTEGER NOT NULL,
    "truckerId" INTEGER NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "processorFeeCents" INTEGER NOT NULL DEFAULT 0,
    "dispatcherCommissionCents" INTEGER NOT NULL DEFAULT 0,
    "refundCents" INTEGER NOT NULL DEFAULT 0,
    "creditCents" INTEGER NOT NULL DEFAULT 0,
    "companyNetCents" INTEGER NOT NULL,
    "paymentMethod" TEXT,
    "transactionId" TEXT NOT NULL,
    "status" "public"."PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "paidAt" TIMESTAMP(3),
    "receiptNumber" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Session" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."TruckerProfile" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "equipmentType" TEXT,
    "equipmentCategoryId" INTEGER,
    "selectedCommissionBps" INTEGER,
    "truckCurrentLocation" TEXT,
    "companyName" TEXT,
    "companyAddress" TEXT,
    "address" TEXT,
    "profileImagePath" TEXT,
    "numberOfTrucks" INTEGER,
    "mcDot" TEXT,
    "assignedConsultantId" INTEGER,
    "accountStatus" "public"."TruckerStatus" NOT NULL DEFAULT 'LEAD',
    "activatedAt" TIMESTAMP(3),
    "preferredLanes" TEXT,
    "avoidedLanes" TEXT,
    "factoringCompany" TEXT,
    "insuranceStatus" TEXT,
    "availability" TEXT,
    "mainProblem" TEXT,
    "packageType" TEXT,
    "billingMethod" "public"."BillingMethod" NOT NULL DEFAULT 'FIXED',
    "ratePercentageBps" INTEGER,
    "profileCompletedAt" TIMESTAMP(3),
    "onboardingCompletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TruckerProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."User" (
    "id" SERIAL NOT NULL,
    "role" "public"."Role" NOT NULL,
    "name" TEXT NOT NULL,
    "username" TEXT,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "passwordHash" TEXT,
    "googleSubject" TEXT,
    "authProvider" TEXT NOT NULL DEFAULT 'EMAIL',
    "status" "public"."UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "emailVerifiedAt" TIMESTAMP(3),
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Agreement_acceptanceCode_key" ON "public"."Agreement"("acceptanceCode" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "Agreement_invoiceId_key" ON "public"."Agreement"("invoiceId" ASC);

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "public"."AuditLog"("createdAt" ASC);

-- CreateIndex
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "public"."AuditLog"("entityType" ASC, "entityId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "ConsultantProfile_userId_key" ON "public"."ConsultantProfile"("userId" ASC);

-- CreateIndex
CREATE INDEX "Conversation_consultantId_lastMessageAt_idx" ON "public"."Conversation"("consultantId" ASC, "lastMessageAt" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "Conversation_truckerId_consultantId_key" ON "public"."Conversation"("truckerId" ASC, "consultantId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "Document_documentRequestId_key" ON "public"."Document"("documentRequestId" ASC);

-- CreateIndex
CREATE INDEX "Document_relatedLoadId_idx" ON "public"."Document"("relatedLoadId" ASC);

-- CreateIndex
CREATE INDEX "Document_truckerId_type_idx" ON "public"."Document"("truckerId" ASC, "type" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "DocumentRequest_truckerId_type_key" ON "public"."DocumentRequest"("truckerId" ASC, "type" ASC);

-- CreateIndex
CREATE INDEX "EquipmentCategory_isActive_displayOrder_idx" ON "public"."EquipmentCategory"("isActive" ASC, "displayOrder" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "EquipmentCategory_name_key" ON "public"."EquipmentCategory"("name" ASC);

-- CreateIndex
CREATE INDEX "Invoice_consultantId_status_idx" ON "public"."Invoice"("consultantId" ASC, "status" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_invoiceNumber_key" ON "public"."Invoice"("invoiceNumber" ASC);

-- CreateIndex
CREATE INDEX "Invoice_truckerId_status_idx" ON "public"."Invoice"("truckerId" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "Lead_assignedToId_idx" ON "public"."Lead"("assignedToId" ASC);

-- CreateIndex
CREATE INDEX "Lead_currentStatus_idx" ON "public"."Lead"("currentStatus" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "Lead_truckerId_key" ON "public"."Lead"("truckerId" ASC);

-- CreateIndex
CREATE INDEX "LeadStatusHistory_leadId_createdAt_idx" ON "public"."LeadStatusHistory"("leadId" ASC, "createdAt" ASC);

-- CreateIndex
CREATE INDEX "Load_consultantId_status_idx" ON "public"."Load"("consultantId" ASC, "status" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "Load_loadRef_key" ON "public"."Load"("loadRef" ASC);

-- CreateIndex
CREATE INDEX "Load_truckerId_status_idx" ON "public"."Load"("truckerId" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "LoadDocument_loadId_idx" ON "public"."LoadDocument"("loadId" ASC);

-- CreateIndex
CREATE INDEX "Message_conversationId_sentAt_idx" ON "public"."Message"("conversationId" ASC, "sentAt" ASC);

-- CreateIndex
CREATE INDEX "MessageAttachment_messageId_idx" ON "public"."MessageAttachment"("messageId" ASC);

-- CreateIndex
CREATE INDEX "Notification_userId_readAt_createdAt_idx" ON "public"."Notification"("userId" ASC, "readAt" ASC, "createdAt" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "Payment_invoiceId_key" ON "public"."Payment"("invoiceId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "Payment_receiptNumber_key" ON "public"."Payment"("receiptNumber" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "Payment_transactionId_key" ON "public"."Payment"("transactionId" ASC);

-- CreateIndex
CREATE INDEX "Payment_truckerId_status_idx" ON "public"."Payment"("truckerId" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "public"."Session"("expiresAt" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "public"."Session"("tokenHash" ASC);

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "public"."Session"("userId" ASC);

-- CreateIndex
CREATE INDEX "TruckerProfile_assignedConsultantId_idx" ON "public"."TruckerProfile"("assignedConsultantId" ASC);

-- CreateIndex
CREATE INDEX "TruckerProfile_equipmentCategoryId_idx" ON "public"."TruckerProfile"("equipmentCategoryId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "TruckerProfile_userId_key" ON "public"."TruckerProfile"("userId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "public"."User"("email" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "User_googleSubject_key" ON "public"."User"("googleSubject" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "public"."User"("username" ASC);

-- AddForeignKey
ALTER TABLE "public"."Agreement" ADD CONSTRAINT "Agreement_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "public"."Invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Agreement" ADD CONSTRAINT "Agreement_truckerId_fkey" FOREIGN KEY ("truckerId") REFERENCES "public"."TruckerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ConsultantProfile" ADD CONSTRAINT "ConsultantProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Conversation" ADD CONSTRAINT "Conversation_consultantId_fkey" FOREIGN KEY ("consultantId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Conversation" ADD CONSTRAINT "Conversation_truckerId_fkey" FOREIGN KEY ("truckerId") REFERENCES "public"."TruckerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Document" ADD CONSTRAINT "Document_documentRequestId_fkey" FOREIGN KEY ("documentRequestId") REFERENCES "public"."DocumentRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Document" ADD CONSTRAINT "Document_relatedLoadId_fkey" FOREIGN KEY ("relatedLoadId") REFERENCES "public"."Load"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Document" ADD CONSTRAINT "Document_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Document" ADD CONSTRAINT "Document_truckerId_fkey" FOREIGN KEY ("truckerId") REFERENCES "public"."TruckerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Document" ADD CONSTRAINT "Document_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."DocumentRequest" ADD CONSTRAINT "DocumentRequest_requestedBy_fkey" FOREIGN KEY ("requestedBy") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."DocumentRequest" ADD CONSTRAINT "DocumentRequest_truckerId_fkey" FOREIGN KEY ("truckerId") REFERENCES "public"."TruckerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Invoice" ADD CONSTRAINT "Invoice_consultantId_fkey" FOREIGN KEY ("consultantId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Invoice" ADD CONSTRAINT "Invoice_truckerId_fkey" FOREIGN KEY ("truckerId") REFERENCES "public"."TruckerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."InvoiceItem" ADD CONSTRAINT "InvoiceItem_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "public"."Invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Lead" ADD CONSTRAINT "Lead_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Lead" ADD CONSTRAINT "Lead_truckerId_fkey" FOREIGN KEY ("truckerId") REFERENCES "public"."TruckerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."LeadStatusHistory" ADD CONSTRAINT "LeadStatusHistory_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "public"."Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Load" ADD CONSTRAINT "Load_consultantId_fkey" FOREIGN KEY ("consultantId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Load" ADD CONSTRAINT "Load_truckerId_fkey" FOREIGN KEY ("truckerId") REFERENCES "public"."TruckerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."LoadDocument" ADD CONSTRAINT "LoadDocument_loadId_fkey" FOREIGN KEY ("loadId") REFERENCES "public"."Load"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."LoadDocument" ADD CONSTRAINT "LoadDocument_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Message" ADD CONSTRAINT "Message_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "public"."Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Message" ADD CONSTRAINT "Message_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."MessageAttachment" ADD CONSTRAINT "MessageAttachment_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "public"."Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."MessageAttachment" ADD CONSTRAINT "MessageAttachment_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Payment" ADD CONSTRAINT "Payment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "public"."Invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Payment" ADD CONSTRAINT "Payment_truckerId_fkey" FOREIGN KEY ("truckerId") REFERENCES "public"."TruckerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."TruckerProfile" ADD CONSTRAINT "TruckerProfile_assignedConsultantId_fkey" FOREIGN KEY ("assignedConsultantId") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."TruckerProfile" ADD CONSTRAINT "TruckerProfile_equipmentCategoryId_fkey" FOREIGN KEY ("equipmentCategoryId") REFERENCES "public"."EquipmentCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."TruckerProfile" ADD CONSTRAINT "TruckerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
