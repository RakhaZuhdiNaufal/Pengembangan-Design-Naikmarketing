-- =====================================================================
--  Design Naikmarketing v2 - Database lengkap (struktur + data awal)
--  Backend : Node.js Express + Prisma
--  DBMS    : MySQL 8 (utf8mb4)
--  Dibuat  : 10 Desember 2026
--
--  Sumber asli struktur: prisma/schema.prisma
--  (file ini = gabungan semua prisma/migrations + data awal)
--
--  Cara import:
--    MySQL Workbench : File > Open SQL Script > pilih file ini > Execute (ikon petir)
--    Terminal        : mysql -u root < database/design_naikmarketing.sql
--
--  Catatan: kalau database dibuat dari file ini (bukan dari npm run db:migrate),
--  jalankan sekali:  npx prisma migrate resolve --applied 20261210052628_init
--              lalu:  npx prisma migrate resolve --applied 20261222030000_email_verifications
--              lalu:  npx prisma migrate resolve --applied 20261222090000_api_v1
--              lalu:  npx prisma migrate resolve --applied 20261228090000_notifications_avatar
--              lalu:  npx prisma migrate resolve --applied 20261229090000_generations
--              lalu:  npx prisma migrate resolve --applied 20261229100000_uploads_text
--              lalu:  npx prisma migrate resolve --applied 20261229120000_account_status_plan_voucher
--              lalu:  npx prisma migrate resolve --applied 20261230090000_plan_commissions
--  Akun admin TIDAK ada di file ini (password rahasia); buat dengan: npm run db:seed
-- =====================================================================

CREATE DATABASE IF NOT EXISTS `design_naikmarketing`
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `design_naikmarketing`;

-- ---------------------------------------------------------------------
--  STRUKTUR TABEL
-- ---------------------------------------------------------------------
-- CreateTable
CREATE TABLE `users` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(30) NULL,
    `password` VARCHAR(100) NOT NULL,
    `role` ENUM('user', 'admin') NOT NULL DEFAULT 'user',
    `status` ENUM('inactive', 'active', 'suspended') NOT NULL DEFAULT 'inactive',
    `activated_at` DATETIME(3) NULL,
    `email_verified_at` DATETIME(3) NULL,
    `referred_by_affiliate_id` INTEGER NULL,
    `last_login_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `users_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `access_tokens` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `token_hash` CHAR(64) NOT NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `last_used_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `access_tokens_token_hash_key`(`token_hash`),
    INDEX `access_tokens_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `password_resets` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `token_hash` CHAR(64) NOT NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `used_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `password_resets_token_hash_key`(`token_hash`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `email_verifications` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `code_hash` CHAR(64) NOT NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `expires_at` DATETIME(3) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `email_verifications_user_id_created_at_idx`(`user_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `products` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(30) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `description` TEXT NULL,
    `price` INTEGER NOT NULL,
    `strike_price` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `products_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `orders` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `order_code` VARCHAR(50) NOT NULL,
    `user_id` INTEGER NOT NULL,
    `product_id` INTEGER NOT NULL,
    `voucher_id` INTEGER NULL,
    `affiliate_id` INTEGER NULL,
    `subtotal` INTEGER NOT NULL,
    `discount` INTEGER NOT NULL DEFAULT 0,
    `total` INTEGER NOT NULL,
    `status` ENUM('pending', 'paid', 'failed', 'expired', 'refunded') NOT NULL DEFAULT 'pending',
    `snap_token` VARCHAR(100) NULL,
    `snap_redirect_url` VARCHAR(255) NULL,
    `payment_type` VARCHAR(50) NULL,
    `transaction_id` VARCHAR(100) NULL,
    `paid_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `orders_order_code_key`(`order_code`),
    INDEX `orders_user_id_created_at_idx`(`user_id`, `created_at`),
    INDEX `orders_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_notifications` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `order_id` INTEGER NULL,
    `order_code` VARCHAR(50) NOT NULL,
    `transaction_status` VARCHAR(30) NULL,
    `fraud_status` VARCHAR(30) NULL,
    `signature_valid` BOOLEAN NOT NULL,
    `payload` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `payment_notifications_order_code_idx`(`order_code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `vouchers` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(30) NOT NULL,
    `type` ENUM('percent', 'fixed') NOT NULL,
    `value` INTEGER NOT NULL,
    `quota` INTEGER NULL,
    `used` INTEGER NOT NULL DEFAULT 0,
    `starts_at` DATETIME(3) NULL,
    `ends_at` DATETIME(3) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `vouchers_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `affiliates` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `code` VARCHAR(30) NOT NULL,
    `commission_amount` INTEGER NOT NULL,
    `balance` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `affiliates_user_id_key`(`user_id`),
    UNIQUE INDEX `affiliates_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `affiliate_commissions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `affiliate_id` INTEGER NOT NULL,
    `order_id` INTEGER NOT NULL,
    `amount` INTEGER NOT NULL,
    `status` ENUM('pending', 'approved', 'paid', 'cancelled') NOT NULL DEFAULT 'pending',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `affiliate_commissions_order_id_key`(`order_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `prompt_histories` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `mode` VARCHAR(40) NOT NULL,
    `label` VARCHAR(255) NULL,
    `primary_color` VARCHAR(20) NULL,
    `prompt` LONGTEXT NOT NULL,
    `snapshot` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `prompt_histories_user_id_created_at_idx`(`user_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `app_settings` (
    `key` VARCHAR(60) NOT NULL,
    `value` JSON NOT NULL,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_referred_by_affiliate_id_fkey` FOREIGN KEY (`referred_by_affiliate_id`) REFERENCES `affiliates`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `access_tokens` ADD CONSTRAINT `access_tokens_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `password_resets` ADD CONSTRAINT `password_resets_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `email_verifications` ADD CONSTRAINT `email_verifications_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_voucher_id_fkey` FOREIGN KEY (`voucher_id`) REFERENCES `vouchers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_affiliate_id_fkey` FOREIGN KEY (`affiliate_id`) REFERENCES `affiliates`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_notifications` ADD CONSTRAINT `payment_notifications_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `affiliates` ADD CONSTRAINT `affiliates_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `affiliate_commissions` ADD CONSTRAINT `affiliate_commissions_affiliate_id_fkey` FOREIGN KEY (`affiliate_id`) REFERENCES `affiliates`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `affiliate_commissions` ADD CONSTRAINT `affiliate_commissions_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prompt_histories` ADD CONSTRAINT `prompt_histories_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- ---------------------------------------------------------------------
--  DATA AWAL: paket harga
-- ---------------------------------------------------------------------
INSERT INTO `products` (`code`, `name`, `description`, `price`, `strike_price`, `is_active`, `created_at`, `updated_at`) VALUES
  ('regular',  'Design Naikmarketing - Akses Selamanya',  'Akses penuh 12 mode, sekali bayar.', 99000,  700000,  1, NOW(3), NOW(3)),
  ('reseller', 'Design Naikmarketing - Lisensi Reseller', 'Paket website untuk dijual ulang.',  290000, 2000000, 1, NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `code` = `code`;

-- ---------------------------------------------------------------------
--  /api/v1: sesi, plan, kuota, order plan, invoice (migrasi 20261222090000_api_v1)
-- ---------------------------------------------------------------------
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


-- AlterTable
ALTER TABLE `users` ADD COLUMN `avatar_file` VARCHAR(60) NULL;

-- CreateTable
CREATE TABLE `notifications` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `type` VARCHAR(30) NOT NULL,
    `title` VARCHAR(100) NOT NULL,
    `body` VARCHAR(255) NOT NULL,
    `read_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `notifications_user_id_created_at_idx`(`user_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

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

-- AlterTable
ALTER TABLE `plan_orders` ADD COLUMN `voucher_id` INTEGER NULL,
    ADD COLUMN `voucher_code` VARCHAR(30) NULL,
    ADD COLUMN `subtotal` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `discount` INTEGER NOT NULL DEFAULT 0;

-- Order lama dibuat tanpa voucher, jadi harga awalnya sama dengan total.
UPDATE `plan_orders` SET `subtotal` = `total`;
ALTER TABLE `plan_orders` MODIFY `subtotal` INTEGER NOT NULL;

-- CreateIndex
CREATE INDEX `plan_orders_voucher_id_status_idx` ON `plan_orders`(`voucher_id`, `status`);

-- AddForeignKey
ALTER TABLE `plan_orders` ADD CONSTRAINT `plan_orders_voucher_id_fkey` FOREIGN KEY (`voucher_id`) REFERENCES `vouchers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- Arti status akun: inactive = email belum diverifikasi, active = sudah, suspended = diblokir.
-- Sebelumnya active berarti sudah membayar, jadi akun lama disesuaikan. Akun yang diblokir tidak diubah.
UPDATE `users` SET `email_verified_at` = COALESCE(`activated_at`, `created_at`) WHERE `status` = 'active' AND `email_verified_at` IS NULL;
UPDATE `users` SET `status` = 'active', `activated_at` = COALESCE(`activated_at`, `email_verified_at`) WHERE `status` = 'inactive' AND `email_verified_at` IS NOT NULL;

-- Komisi affiliate bisa berasal dari order lama atau order plan.
-- AlterTable
ALTER TABLE `affiliate_commissions` MODIFY `order_id` INTEGER NULL,
    ADD COLUMN `plan_order_id` INTEGER NULL;

-- CreateIndex
CREATE UNIQUE INDEX `affiliate_commissions_plan_order_id_key` ON `affiliate_commissions`(`plan_order_id`);

-- AddForeignKey
ALTER TABLE `affiliate_commissions` ADD CONSTRAINT `affiliate_commissions_plan_order_id_fkey` FOREIGN KEY (`plan_order_id`) REFERENCES `plan_orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Data awal plan. Angka dari spesifikasi 4.3 (sama dengan mode demo frontend).
INSERT INTO `plans` (`slug`, `name`, `description`, `badge`, `price`, `billing_period`, `image_quota`, `token_quota`, `daily_image_limit`, `max_images_per_request`, `max_output_tokens`, `allowed_qualities`, `allowed_sizes`, `gallery_retention_days`, `services`) VALUES
  ('free', 'Free', 'Coba studio tanpa biaya.', NULL, 0, 'monthly', 5, 5000, 2, 1, 400, '["low"]', '["1024x1024"]', 7, '["generate","banner","carousel","thumbnail","typography"]'),
  ('starter', 'Starter', 'Untuk konten rutin harian.', NULL, 99000, 'monthly', 50, 80000, 10, 2, 800, '["low","medium"]', '["1024x1024","1024x1536","1536x1024"]', 30, '["generate","banner","carousel","gridfeed","thumbnail","typography","copywriting","facecard","menufb","logoaffiliate","tryonaffiliate","reviewaffiliate","storyboardaffiliate"]'),
  ('pro', 'Pro', 'Semua kualitas untuk tim kreatif.', 'Paling Populer', 249000, 'monthly', 150, 220000, 25, 4, 1200, '["low","medium","high"]', '["1024x1024","1024x1536","1536x1024"]', 90, '["generate","banner","carousel","gridfeed","thumbnail","typography","copywriting","facecard","menufb","logoaffiliate","tryonaffiliate","reviewaffiliate","storyboardaffiliate"]'),
  ('business', 'Business', 'Volume besar, prioritas antrean.', NULL, 2490000, 'yearly', 1500, 2200000, 60, 4, 1600, '["low","medium","high"]', '["1024x1024","1024x1536","1536x1024"]', 365, '["generate","banner","carousel","gridfeed","thumbnail","typography","copywriting","facecard","menufb","logoaffiliate","tryonaffiliate","reviewaffiliate","storyboardaffiliate"]');
