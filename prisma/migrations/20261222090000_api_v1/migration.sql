-- AlterTable
ALTER TABLE `users` ADD COLUMN `history_imported_at` DATETIME(3) NULL;

-- AlterTable
ALTER TABLE `access_tokens` ADD COLUMN `session_id` INTEGER NULL;

-- CreateTable
CREATE TABLE `sessions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `refresh_hash` CHAR(64) NOT NULL,
    `previous_hash` CHAR(64) NULL,
    `user_agent` VARCHAR(255) NOT NULL DEFAULT '',
    `ip` VARCHAR(45) NOT NULL DEFAULT '',
    `expires_at` DATETIME(3) NOT NULL,
    `last_used_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `sessions_refresh_hash_key`(`refresh_hash`),
    INDEX `sessions_previous_hash_idx`(`previous_hash`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `plans` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `slug` VARCHAR(30) NOT NULL,
    `name` VARCHAR(60) NOT NULL,
    `description` VARCHAR(255) NOT NULL,
    `badge` VARCHAR(40) NULL,
    `price` INTEGER NOT NULL,
    `strike_price` INTEGER NULL,
    `billing_period` ENUM('monthly', 'yearly') NOT NULL DEFAULT 'monthly',
    `image_quota` INTEGER NOT NULL,
    `token_quota` INTEGER NOT NULL,
    `daily_image_limit` INTEGER NOT NULL,
    `max_images_per_request` INTEGER NOT NULL,
    `max_output_tokens` INTEGER NOT NULL,
    `allowed_qualities` JSON NOT NULL,
    `allowed_sizes` JSON NOT NULL,
    `gallery_retention_days` INTEGER NOT NULL,
    `services` JSON NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `plans_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `subscriptions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `plan_id` INTEGER NOT NULL,
    `plan_order_id` INTEGER NULL,
    `started_at` DATETIME(3) NOT NULL,
    `period_end` DATETIME(3) NOT NULL,
    `image_quota` INTEGER NOT NULL,
    `token_quota` INTEGER NOT NULL,
    `images_used` INTEGER NOT NULL DEFAULT 0,
    `tokens_used` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `subscriptions_user_id_key`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `usage_ledger` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `type` ENUM('plan_grant', 'reserve', 'settle', 'release', 'admin_adjust', 'expire') NOT NULL,
    `images` INTEGER NOT NULL,
    `tokens` INTEGER NOT NULL,
    `note` VARCHAR(255) NOT NULL DEFAULT '',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `usage_ledger_user_id_created_at_idx`(`user_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `plan_orders` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `order_code` VARCHAR(50) NOT NULL,
    `user_id` INTEGER NOT NULL,
    `plan_id` INTEGER NOT NULL,
    `plan_name` VARCHAR(60) NOT NULL,
    `total` INTEGER NOT NULL,
    `status` ENUM('pending', 'paid', 'failed', 'expired', 'cancelled', 'refunded') NOT NULL DEFAULT 'pending',
    `snap_token` VARCHAR(100) NULL,
    `snap_redirect_url` VARCHAR(255) NULL,
    `payment_type` VARCHAR(50) NULL,
    `transaction_id` VARCHAR(100) NULL,
    `paid_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `plan_orders_order_code_key`(`order_code`),
    INDEX `plan_orders_user_id_created_at_idx`(`user_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `invoices` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `plan_order_id` INTEGER NOT NULL,
    `buyer_name` VARCHAR(100) NOT NULL,
    `buyer_email` VARCHAR(191) NOT NULL,
    `issued_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `invoices_plan_order_id_key`(`plan_order_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `access_tokens` ADD CONSTRAINT `access_tokens_session_id_fkey` FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `subscriptions` ADD CONSTRAINT `subscriptions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `subscriptions` ADD CONSTRAINT `subscriptions_plan_id_fkey` FOREIGN KEY (`plan_id`) REFERENCES `plans`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `subscriptions` ADD CONSTRAINT `subscriptions_plan_order_id_fkey` FOREIGN KEY (`plan_order_id`) REFERENCES `plan_orders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `usage_ledger` ADD CONSTRAINT `usage_ledger_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `plan_orders` ADD CONSTRAINT `plan_orders_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `plan_orders` ADD CONSTRAINT `plan_orders_plan_id_fkey` FOREIGN KEY (`plan_id`) REFERENCES `plans`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_plan_order_id_fkey` FOREIGN KEY (`plan_order_id`) REFERENCES `plan_orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;


-- Data awal plan. Angka dari spesifikasi 4.3 (sama dengan mode demo frontend).
INSERT INTO `plans` (`slug`, `name`, `description`, `badge`, `price`, `billing_period`, `image_quota`, `token_quota`, `daily_image_limit`, `max_images_per_request`, `max_output_tokens`, `allowed_qualities`, `allowed_sizes`, `gallery_retention_days`, `services`) VALUES
  ('free', 'Free', 'Coba studio tanpa biaya.', NULL, 0, 'monthly', 5, 5000, 2, 1, 400, '["low"]', '["1024x1024"]', 7, '["generate","banner","carousel","thumbnail","typography"]'),
  ('starter', 'Starter', 'Untuk konten rutin harian.', NULL, 99000, 'monthly', 50, 80000, 10, 2, 800, '["low","medium"]', '["1024x1024","1024x1536","1536x1024"]', 30, '["generate","banner","carousel","gridfeed","thumbnail","typography","copywriting","facecard","menufb","logoaffiliate","tryonaffiliate","reviewaffiliate","storyboardaffiliate"]'),
  ('pro', 'Pro', 'Semua kualitas untuk tim kreatif.', 'Paling Populer', 249000, 'monthly', 150, 220000, 25, 4, 1200, '["low","medium","high"]', '["1024x1024","1024x1536","1536x1024"]', 90, '["generate","banner","carousel","gridfeed","thumbnail","typography","copywriting","facecard","menufb","logoaffiliate","tryonaffiliate","reviewaffiliate","storyboardaffiliate"]'),
  ('business', 'Business', 'Volume besar, prioritas antrean.', NULL, 2490000, 'yearly', 1500, 2200000, 60, 4, 1600, '["low","medium","high"]', '["1024x1024","1024x1536","1536x1024"]', 365, '["generate","banner","carousel","gridfeed","thumbnail","typography","copywriting","facecard","menufb","logoaffiliate","tryonaffiliate","reviewaffiliate","storyboardaffiliate"]');
