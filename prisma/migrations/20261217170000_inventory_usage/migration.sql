CREATE TYPE "ContainerMode" AS ENUM ('WORDS', 'MEASUREMENT');
CREATE TYPE "ContainerUnit" AS ENUM ('LB', 'OZ', 'G', 'KG', 'GAL', 'QT', 'FL_OZ', 'L', 'COUNT');

ALTER TABLE "InventoryItem"
  ADD COLUMN "containerMode" "ContainerMode" NOT NULL DEFAULT 'WORDS',
  ADD COLUMN "containerText" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "containerAmount" DECIMAL(12,4) NOT NULL DEFAULT 1,
  ADD COLUMN "containerUnit" "ContainerUnit" NOT NULL DEFAULT 'COUNT',
  ADD COLUMN "containerNote" TEXT NOT NULL DEFAULT '';

CREATE TABLE "InventoryDayUse" (
    "id" TEXT NOT NULL,
    "inventoryItemId" TEXT NOT NULL,
    "businessDate" TEXT NOT NULL,
    "containers" DECIMAL(12,4) NOT NULL,
    "employeeId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InventoryDayUse_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "InventoryDayUse_inventoryItemId_businessDate_key" ON "InventoryDayUse"("inventoryItemId", "businessDate");
CREATE INDEX "InventoryDayUse_businessDate_idx" ON "InventoryDayUse"("businessDate");

ALTER TABLE "InventoryDayUse" ADD CONSTRAINT "InventoryDayUse_inventoryItemId_fkey" FOREIGN KEY ("inventoryItemId") REFERENCES "InventoryItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InventoryDayUse" ADD CONSTRAINT "InventoryDayUse_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;
