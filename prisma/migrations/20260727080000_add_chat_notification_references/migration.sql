-- Add durable, recipient-scoped chat notification metadata without changing
-- existing invoice, payment, document, load, or general notifications.
ALTER TABLE `Notification`
    ADD COLUMN `type` VARCHAR(191) NOT NULL DEFAULT 'GENERAL',
    ADD COLUMN `conversationId` INTEGER NULL,
    ADD COLUMN `messageId` INTEGER NULL;

CREATE UNIQUE INDEX `Notification_userId_messageId_key` ON `Notification`(`userId`, `messageId`);
CREATE INDEX `Notification_userId_readAt_type_createdAt_idx` ON `Notification`(`userId`, `readAt`, `type`, `createdAt`);
CREATE INDEX `Notification_type_createdAt_idx` ON `Notification`(`type`, `createdAt`);
CREATE INDEX `Notification_conversationId_idx` ON `Notification`(`conversationId`);
CREATE INDEX `Notification_messageId_idx` ON `Notification`(`messageId`);

ALTER TABLE `Notification`
    ADD CONSTRAINT `Notification_conversationId_fkey`
    FOREIGN KEY (`conversationId`) REFERENCES `Conversation`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
    ADD CONSTRAINT `Notification_messageId_fkey`
    FOREIGN KEY (`messageId`) REFERENCES `Message`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;
