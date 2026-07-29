ALTER TABLE `InvoiceItem`
    ADD COLUMN `loadRef` VARCHAR(191) NULL,
    ADD COLUMN `loadDate` DATETIME(3) NULL,
    ADD COLUMN `broker` VARCHAR(191) NULL,
    ADD COLUMN `origin` VARCHAR(191) NULL,
    ADD COLUMN `destination` VARCHAR(191) NULL,
    ADD COLUMN `loadAmountCents` INTEGER NULL,
    ADD COLUMN `dispatchPercentage` DOUBLE NULL;