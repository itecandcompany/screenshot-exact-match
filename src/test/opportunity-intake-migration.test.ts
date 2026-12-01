import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

let migration = "";

beforeAll(async () => {
  migration = await readFile(
    resolve(process.cwd(), "supabase/migrations/20261117065727_nextdoor_plus_opportunity_intake.sql"),
    "utf8",
  );
});

describe("Nextdoor Plus opportunity-intake migration", () => {
  it("keeps the source URL constraint inside a complete SQL string literal", () => {
    expect(migration).toContain(
      "source_url text not null check (char_length(source_url) <= 2048 and source_url ~* '^https?://[^[:space:]/?#@]+([/?#][^[:space:]@]*)?'),",
    );
  });

  it("restricts new submissions to the pending review state", () => {
    expect(migration).toMatch(
      /status text not null default 'pending' check \(status in \('pending', 'approved', 'rejected'\)\)/i,
    );
  });
});
