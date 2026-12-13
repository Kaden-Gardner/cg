import { ensureSeed } from "../src/lib/seed";

ensureSeed()
  .then(() => {
    console.log("Seed complete.");
  })
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Seed failed");
    process.exit(1);
  });
