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
