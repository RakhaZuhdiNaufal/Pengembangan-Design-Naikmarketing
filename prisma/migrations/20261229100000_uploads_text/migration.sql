-- AlterTable
ALTER TABLE `generations` ADD COLUMN `upload_ids` JSON NULL;

-- AlterTable
ALTER TABLE `generation_assets` ADD COLUMN `text` TEXT NULL,
    MODIFY `file` VARCHAR(60) NULL,
    MODIFY `mime` VARCHAR(30) NULL;

-- CreateTable
CREATE TABLE `uploads` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `file` VARCHAR(60) NOT NULL,
    `mime` VARCHAR(30) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `uploads_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `uploads` ADD CONSTRAINT `uploads_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

