import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

let core = "";
let policies = "";
let helpers = "";
let hardening = "";

beforeAll(async () => {
  const migrations = "supabase/migrations";
  [core, policies, helpers, hardening] = await Promise.all([
    readFile(resolve(process.cwd(), migrations, "20261114230006_nextdoor_plus_core_schema.sql"), "utf8"),
    readFile(resolve(process.cwd(), migrations, "20261114231015_nextdoor_plus_rls_access_policies.sql"), "utf8"),
    readFile(resolve(process.cwd(), migrations, "20261114231037_nextdoor_plus_rls_helper_functions.sql"), "utf8"),
    readFile(resolve(process.cwd(), migrations, "20261114231147_nextdoor_plus_rls_policy_hardening.sql"), "utf8"),
  ]);
});

describe("reconstructed Nextdoor Plus baseline migrations", () => {
  it("restores all six core tables and their identity/relationship constraints", () => {
    for (const table of [
      "profiles",
      "workspaces",
      "workspace_members",
      "opportunities",
      "saved_opportunities",
      "opportunity_activity",
    ]) {
      expect(core).toMatch(new RegExp(`create table if not exists public\\.${table}\\b`, "i"));
    }

    expect(core).toMatch(/references auth\.users\(id\) on delete cascade/i);
    expect(core).toMatch(/unique \(workspace_id,\s*opportunity_id\)/i);
    expect(core).toMatch(/primary key \(workspace_id,\s*user_id\)/i);
    expect(core).toMatch(/role in \('owner',\s*'admin',\s*'member'\)/i);
    expect(core).toMatch(/event_type in \('saved',\s*'status_changed',\s*'note_added',\s*'follow_up_set',\s*'dismissed'\)/i);
    expect(core).toMatch(/opportunities_country_status_idx/i);
    expect(core).toMatch(/saved_opportunities_workspace_idx/i);
    expect(core).toMatch(/opportunity_activity_workspace_idx/i);
  });

  it("enables RLS and starts with authenticated, owner-scoped policies", () => {
    for (const table of [
      "profiles",
      "workspaces",
      "workspace_members",
      "opportunities",
      "saved_opportunities",
      "opportunity_activity",
    ]) {
      expect(policies).toMatch(new RegExp(`alter table public\\.${table} enable row level security`, "i"));
    }

    expect(policies).toMatch(/to authenticated/i);
    expect(policies).toMatch(/auth\.uid\(\)/i);
    expect(policies).toMatch(/status = 'open' and published_at is not null/i);
    expect(policies).not.toMatch(/to anon/i);
  });

  it("uses tightly scoped membership helpers with an empty search path", () => {
    expect(helpers.match(/create or replace function private\.is_workspace_member/gi)).toHaveLength(1);
    expect(helpers.match(/create or replace function private\.is_workspace_owner/gi)).toHaveLength(1);
    const helperSql = helpers.replace(/--.*$/gm, "");
    expect(helperSql.match(/security definer/gi)).toHaveLength(2);
    expect(helpers).toMatch(/set search_path = ''/i);
    expect(helpers).toMatch(/revoke all on schema private from public, anon/i);
    expect(helpers).toMatch(/grant usage on schema private to authenticated/i);
    expect(helpers).toMatch(/grant execute on function private\.is_workspace_member\(uuid\) to authenticated/i);
    expect(helpers).toMatch(/grant execute on function private\.is_workspace_owner\(uuid\) to authenticated/i);
    expect(helpers).toMatch(/private\.is_workspace_member\(workspace_id\)/i);
    expect(helpers).toMatch(/private\.is_workspace_owner\(workspace_id\)/i);
  });

  it("hands every legacy policy name to the following hardening migration", () => {
    const legacyPolicyNames = [
      "Authenticated users can browse published opportunities",
      "Workspace members can add opportunity activity",
      "Workspace members can read opportunity activity",
      "Profiles are readable by their owner",
      "Users can create their own profile",
      "Users can update their own profile",
      "Workspace members can read saved opportunities",
      "Workspace members can remove saved opportunities",
      "Workspace members can save opportunities",
      "Workspace members can read memberships",
      "Workspace owners can add members",
      "Workspace owners can remove members",
      "Users can create owned workspaces",
      "Workspace members can read their workspaces",
    ];

    for (const name of legacyPolicyNames) {
      expect(policies).toContain(`"${name}"`);
      expect(hardening).toContain(`"${name}"`);
    }

    expect(policies).toContain('"Workspace owners can update workspaces"');
  });
});
