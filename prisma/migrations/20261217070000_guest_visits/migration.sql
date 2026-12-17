ALTER TABLE "Order" ADD COLUMN "guestVisitId" TEXT;
ALTER TABLE "Order" ADD COLUMN "guestNumber" INTEGER;

CREATE TABLE "GuestVisit" (
    "id" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuestVisit_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GuestVisit_tokenHash_key" ON "GuestVisit"("tokenHash");
CREATE INDEX "GuestVisit_number_expiresAt_idx" ON "GuestVisit"("number", "expiresAt");
CREATE INDEX "Order_guestVisitId_idx" ON "Order"("guestVisitId");
CREATE INDEX "Order_guestNumber_idx" ON "Order"("guestNumber");

ALTER TABLE "Order" ADD CONSTRAINT "Order_guestVisitId_fkey" FOREIGN KEY ("guestVisitId") REFERENCES "GuestVisit"("id") ON DELETE SET NULL ON UPDATE CASCADE;
