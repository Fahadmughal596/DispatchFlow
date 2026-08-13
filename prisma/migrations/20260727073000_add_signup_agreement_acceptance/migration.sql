-- Separate signup acceptance from the existing invoice-linked Agreement table.
CREATE TABLE "AgreementAcceptance" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "agreementType" VARCHAR(191) NOT NULL,
    "version" VARCHAR(191) NOT NULL,
    "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ipAddress" VARCHAR(191),
    "userAgent" TEXT,
    "acceptanceCode" VARCHAR(191) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgreementAcceptance_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AgreementAcceptance_acceptanceCode_key"
ON "AgreementAcceptance"("acceptanceCode");

CREATE UNIQUE INDEX "AgreementAcceptance_userId_agreementType_version_key"
ON "AgreementAcceptance"("userId", "agreementType", "version");

CREATE INDEX "AgreementAcceptance_userId_acceptedAt_idx"
ON "AgreementAcceptance"("userId", "acceptedAt");

CREATE INDEX "AgreementAcceptance_agreementType_version_idx"
ON "AgreementAcceptance"("agreementType", "version");

ALTER TABLE "AgreementAcceptance"
ADD CONSTRAINT "AgreementAcceptance_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
