CREATE TABLE "SiteLocation" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "currentPlace" TEXT NOT NULL,
    "nextPlace" TEXT NOT NULL DEFAULT '',
    "hours" TEXT NOT NULL,
    "directionsAddress" TEXT NOT NULL,
    "directionsUrl" TEXT NOT NULL DEFAULT '',
    "open" BOOLEAN NOT NULL DEFAULT true,
    "updatedBy" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SiteLocation_pkey" PRIMARY KEY ("id")
);

INSERT INTO "SiteLocation" (
    "id",
    "currentPlace",
    "nextPlace",
    "hours",
    "directionsAddress",
    "directionsUrl",
    "open",
    "updatedBy"
) VALUES (
    1,
    'Town Square Harbor Park — Main Lot',
    'Saturday Farmers Market • 8:00 AM',
    'Today • 7:00 AM – 2:00 PM',
    'Town Square Harbor Park',
    '',
    true,
    ''
);
