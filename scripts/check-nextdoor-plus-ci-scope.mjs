import { readFileSync } from "node:fs";

const workflowPath = new URL("../.github/workflows/nextdoor-plus-ci.yml", import.meta.url);
const workflow = readFileSync(workflowPath, "utf8");

const requiredChecks = [
  "scripts/check-nextdoor-plus-site-shell.mjs",
  "scripts/verify-nextdoor-plus-migrations.sh",
  "src/lib/supabase/public-config.ts",
  "src/test/supabase-public-config.test.ts",
  "bun run test",
  "bun run build",
  "bun run check:nextdoor-plus-public-bundle",
  "tsconfig.nextdoor-plus.json",
];

const missing = requiredChecks.filter((entry) => !workflow.includes(entry));

if (missing.length > 0) {
  console.error("Nextdoor Plus CI is missing required coverage:");
  for (const entry of missing) console.error(`- ${entry}`);
  process.exitCode = 1;
} else {
  console.log("Nextdoor Plus CI coverage contract is complete.");
}
