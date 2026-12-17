ALTER TABLE "Settings" ALTER COLUMN "timeZone" SET DEFAULT 'America/Denver';
UPDATE "Settings" SET "timeZone" = 'America/Denver' WHERE "timeZone" = 'America/Chicago';
