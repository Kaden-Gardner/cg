-- Next issued ticket is 0000. Numbers already on orders stay put and display as 4-digit hex.
UPDATE "Counter" SET "value" = 0 WHERE "id" = 'ticket';

-- Customers are identified by their code. Closing an account clears login details and keeps the code.
ALTER TABLE "Customer" DROP COLUMN "name";
ALTER TABLE "Customer" ALTER COLUMN "email" DROP NOT NULL;
ALTER TABLE "Customer" ADD COLUMN "deletedAt" TIMESTAMP(3);
ALTER TABLE "Customer" ADD COLUMN "termsAcceptedAt" TIMESTAMP(3);
ALTER TABLE "Customer" ADD COLUMN "termsVersion" TEXT;
