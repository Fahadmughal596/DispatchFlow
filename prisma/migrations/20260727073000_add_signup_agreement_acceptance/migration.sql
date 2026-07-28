-- Separate signup acceptance from the existing invoice-linked Agreement table.
CREATE TABLE `AgreementAcceptance` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` INTEGER NOT NULL,
    `agreementType` VARCHAR(191) NOT NULL,
    `version` VARCHAR(191) NOT NULL,
    `acceptedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `ipAddress` VARCHAR(191) NULL,
    `userAgent` TEXT NULL,
    `acceptanceCode` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `AgreementAcceptance_acceptanceCode_key`(`acceptanceCode`),
    UNIQUE INDEX `AgreementAcceptance_userId_agreementType_version_key`(`userId`, `agreementType`, `version`),
    INDEX `AgreementAcceptance_userId_acceptedAt_idx`(`userId`, `acceptedAt`),
    INDEX `AgreementAcceptance_agreementType_version_idx`(`agreementType`, `version`),
    PRIMARY KEY (`id`),
    CONSTRAINT `AgreementAcceptance_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
