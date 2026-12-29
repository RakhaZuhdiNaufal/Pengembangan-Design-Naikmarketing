-- CreateTable
CREATE TABLE `generations` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `idempotency_key` VARCHAR(100) NULL,
    `service` VARCHAR(40) NOT NULL,
    `type` VARCHAR(20) NOT NULL,
    `status` ENUM('queued', 'processing', 'succeeded', 'failed', 'rejected', 'cancelled') NOT NULL DEFAULT 'queued',
    `prompts` JSON NOT NULL,
    `options` JSON NOT NULL,
    `size` VARCHAR(20) NOT NULL,
    `images_reserved` INTEGER NOT NULL,
    `tokens_estimated` INTEGER NOT NULL,
    `total_tokens` INTEGER NULL,
    `error` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `finished_at` DATETIME(3) NULL,

    INDEX `generations_user_id_created_at_idx`(`user_id`, `created_at`),
    UNIQUE INDEX `generations_user_id_idempotency_key_key`(`user_id`, `idempotency_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `generation_assets` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `generation_id` INTEGER NOT NULL,
    `file` VARCHAR(60) NOT NULL,
    `mime` VARCHAR(30) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `generations` ADD CONSTRAINT `generations_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `generation_assets` ADD CONSTRAINT `generation_assets_generation_id_fkey` FOREIGN KEY (`generation_id`) REFERENCES `generations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

