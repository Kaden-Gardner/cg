-- Davis County prices, plus estimates for items the sheet does not name.
-- Existing production menu rows are updated in place. Seed still fills an empty menu.

UPDATE "MenuItem" SET "priceCents" = 1699, "priceLabel" = '$16.99' WHERE id = 'the-skipper';
UPDATE "MenuItem" SET "priceCents" = 849, "priceLabel" = '$8.49' WHERE id = 'commodore-burger';
UPDATE "MenuItem" SET "priceCents" = 849, "priceLabel" = '$8.49' WHERE id = 'bahama-burger';
UPDATE "MenuItem" SET "priceCents" = 849, "priceLabel" = '$8.49' WHERE id = 'bahama-wrap';
UPDATE "MenuItem" SET "priceCents" = 949, "priceLabel" = '$9.49' WHERE id = 'sandbar-porkie';
UPDATE "MenuItem" SET "priceCents" = 549, "priceLabel" = '$5.49' WHERE id = 'yacht-dog';
UPDATE "MenuItem" SET "priceCents" = 849, "priceLabel" = '$8.49' WHERE id = 'boardwalk-burrito';
UPDATE "MenuItem" SET "priceCents" = 425, "priceLabel" = '$4.25' WHERE id = 'sunrise-pockets';
UPDATE "MenuItem" SET "priceCents" = 325, "priceLabel" = '$3.25' WHERE id = 'beach-stix';
UPDATE "MenuItem" SET "priceCents" = 599, "priceLabel" = '$5.99' WHERE id = 'portside-potatoes';
UPDATE "MenuItem" SET "priceCents" = 299, "priceLabel" = '$2.99' WHERE id = 'coastal-cob';
UPDATE "MenuItem" SET "priceCents" = 349, "priceLabel" = '$3.49' WHERE id = 'admirals-bacon';
UPDATE "MenuItem" SET "priceCents" = 200, "priceLabel" = '$2.00' WHERE id = 'canned-soda';
UPDATE "MenuItem" SET "priceCents" = 1899, "priceLabel" = '$18.99' WHERE id = 'presidential-suite';
UPDATE "MenuItem" SET "priceCents" = 1299, "priceLabel" = '$12.99' WHERE id = 'bermuda-commodore';
UPDATE "MenuItem" SET "priceCents" = 1299, "priceLabel" = '$12.99' WHERE id = 'bermuda-bahama-burger';
UPDATE "MenuItem" SET "priceCents" = 1299, "priceLabel" = '$12.99' WHERE id = 'bermuda-bahama-wrap';
UPDATE "MenuItem" SET "priceCents" = 1399, "priceLabel" = '$13.99' WHERE id = 'bermuda-sandbar-porkie';
UPDATE "MenuItem" SET "priceCents" = 1299, "priceLabel" = '$12.99' WHERE id = 'bermuda-boardwalk-burrito';
UPDATE "MenuItem" SET "priceCents" = 649, "priceLabel" = '$6.49' WHERE id = 'bermuda-sunrise-pockets';
UPDATE "MenuItem" SET "priceCents" = 799, "priceLabel" = '$7.99' WHERE id = 'bermuda-yacht-dog';
UPDATE "MenuItem" SET "priceCents" = 649, "priceLabel" = '$6.49' WHERE id = 'bermuda-beach-stix';
UPDATE "MenuItem" SET "priceCents" = 949, "priceLabel" = '$9.49' WHERE id = 'bermuda-portside-potatoes';

UPDATE "MenuItem" SET "doubleDeckerCents" = 250 WHERE id IN ('commodore-burger', 'bahama-burger', 'bahama-wrap');
UPDATE "MenuItem" SET "baconAddonCents" = 150 WHERE "baconAddonCents" IS NOT NULL;
UPDATE "MenuItem" SET "miniMealCents" = 649 WHERE "miniMealCents" IS NOT NULL;

ALTER TABLE "Employee" ADD COLUMN "phone" TEXT;

ALTER TABLE "Settings" ADD COLUMN "pointsPromoEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Settings" ADD COLUMN "pointsPromo" INTEGER NOT NULL DEFAULT 50;

CREATE TABLE "Customer" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "pointsBalance" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Customer_email_key" ON "Customer"("email");
CREATE UNIQUE INDEX "Customer_code_key" ON "Customer"("code");

CREATE TABLE "CustomerSession" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerSession_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CustomerSession_tokenHash_key" ON "CustomerSession"("tokenHash");
CREATE INDEX "CustomerSession_customerId_idx" ON "CustomerSession"("customerId");

ALTER TABLE "CustomerSession" ADD CONSTRAINT "CustomerSession_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Order" ADD COLUMN "customerId" TEXT;
ALTER TABLE "Order" ADD COLUMN "customerCode" TEXT;
ALTER TABLE "Order" ADD COLUMN "pointsAwarded" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN "pointsRedeemed" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN "pointsReversed" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "Order_customerId_idx" ON "Order"("customerId");

ALTER TABLE "Order" ADD CONSTRAINT "Order_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TYPE "PointsKind" AS ENUM ('AWARD', 'REDEEM', 'AWARD_REVERSAL', 'REDEEM_REVERSAL');

CREATE TABLE "PointsLedger" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "employeeId" TEXT,
    "kind" "PointsKind" NOT NULL,
    "points" INTEGER NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PointsLedger_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PointsLedger_orderId_kind_key" ON "PointsLedger"("orderId", "kind");
CREATE INDEX "PointsLedger_customerId_createdAt_idx" ON "PointsLedger"("customerId", "createdAt");

ALTER TABLE "PointsLedger" ADD CONSTRAINT "PointsLedger_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PointsLedger" ADD CONSTRAINT "PointsLedger_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PointsLedger" ADD CONSTRAINT "PointsLedger_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "CrewLoginChallenge" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "approvedAt" TIMESTAMP(3),
    "consumedAt" TIMESTAMP(3),
    "proofHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrewLoginChallenge_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CrewLoginChallenge_proofHash_key" ON "CrewLoginChallenge"("proofHash");
CREATE INDEX "CrewLoginChallenge_employeeId_createdAt_idx" ON "CrewLoginChallenge"("employeeId", "createdAt");

ALTER TABLE "CrewLoginChallenge" ADD CONSTRAINT "CrewLoginChallenge_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
