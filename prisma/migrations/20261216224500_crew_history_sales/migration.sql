-- Additive, backward-compatible columns and a status log.
-- Existing orders, inventory, and settings rows are left in place.
-- salesTaxEnabled stays false unless a tax percent was already configured.

ALTER TABLE "Settings" ADD COLUMN "salesTaxEnabled" BOOLEAN NOT NULL DEFAULT false;

UPDATE "Settings" SET "salesTaxEnabled" = true WHERE "salesTaxPercent" > 0;

ALTER TABLE "Order" ADD COLUMN "refunded" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "Order_createdAt_idx" ON "Order"("createdAt");

CREATE TABLE "OrderEvent" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "status" "OrderStatus" NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "employeeId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "OrderEvent_orderId_createdAt_idx" ON "OrderEvent"("orderId", "createdAt");

ALTER TABLE "OrderEvent" ADD CONSTRAINT "OrderEvent_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "OrderEvent" ADD CONSTRAINT "OrderEvent_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;
