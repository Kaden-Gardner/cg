-- Lets a fresh visit revoke the current login.
-- Existing employees stay at version 0, so a session issued before this
-- column existed keeps working until that visit is ended.

ALTER TABLE "Employee" ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;
