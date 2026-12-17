ALTER TABLE "Customer" ADD COLUMN "displayName" TEXT NOT NULL DEFAULT '';

INSERT INTO "Customer" ("id", "email", "passwordHash", "code", "displayName", "pointsBalance", "createdAt")
SELECT 'ss-retirement', NULL, '', 'FFFFFFFF', 'SS Retirement', 0, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "Customer" WHERE "code" = 'FFFFFFFF');

UPDATE "Customer" SET "displayName" = 'SS Retirement', "email" = NULL, "passwordHash" = '' WHERE "code" = 'FFFFFFFF';
