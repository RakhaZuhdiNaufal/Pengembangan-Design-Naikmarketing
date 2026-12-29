-- Komisi affiliate bisa berasal dari order lama atau order plan.
-- AlterTable
ALTER TABLE `affiliate_commissions` MODIFY `order_id` INTEGER NULL,
    ADD COLUMN `plan_order_id` INTEGER NULL;

-- CreateIndex
CREATE UNIQUE INDEX `affiliate_commissions_plan_order_id_key` ON `affiliate_commissions`(`plan_order_id`);

-- AddForeignKey
ALTER TABLE `affiliate_commissions` ADD CONSTRAINT `affiliate_commissions_plan_order_id_fkey` FOREIGN KEY (`plan_order_id`) REFERENCES `plan_orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
