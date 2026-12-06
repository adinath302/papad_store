-- AlterTable
ALTER TABLE `order` RENAME COLUMN `razorpayOrderId` TO `cashfreeOrderId`,
    RENAME COLUMN `razorpayPaymentId` TO `cashfreePaymentId`;

ALTER TABLE `refund` RENAME COLUMN `razorpayRefundId` TO `cashfreeRefundId`;
