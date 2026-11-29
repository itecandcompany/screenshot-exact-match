import { describe, expect, it } from "vitest";
import type { OpportunitySubmission } from "@/lib/supabase/client";
import {
  buildOpportunitySubmissionQuery,
  createOpportunitySubmissionPage,
  filterOpportunitySubmissions,
  OPPORTUNITY_SUBMISSION_PAGE_SIZE,
} from "@/lib/opportunity-submission-filters";

function submission(
  id: string,
  status: OpportunitySubmission["status"],
  overrides: Partial<OpportunitySubmission> = {},
): OpportunitySubmission {
  return {
    id,
    submitted_by: "user-1",
    title: "Arusha outdoor campaign",
    description: "A local advertising opportunity.",
    country: "Tanzania",
    region: "Arusha",
    city: "Arusha",
    channel: "Outdoor",
    opportunity_type: "Media placement",
    deadline: null,
    source_url: "https://example.org/arusha",
    source_name: "Official Publisher",
    source_evidence: "The publisher confirms the placement and application process.",
    status,
    review_note: null,
    reviewed_at: null,
    published_opportunity_id: null,
    created_at: "2026-11-28T06:00:00.000Z",
    ...overrides,
  };
}

const rows = [
  submission("pending-1", "pending"),
  submission("approved-1", "approved", {
    title: "Dar es Salaam radio campaign",
    source_url: "https://radio.example.org/advertise",
    source_name: "Radio Tanzania",
    region: "Dar es Salaam",
  }),
  submission("rejected-1", "rejected", {
    title: "Mwanza billboard proposal",
    source_evidence: "The source page did not confirm an active advertising placement.",
    review_note: "Please provide a current official source.",
  }),
];

describe("filterOpportunitySubmissions", () => {
  it("returns all statuses when the filter is all", () => {
    expect(filterOpportunitySubmissions(rows, { query: "", status: "all" })).toHaveLength(3);
  });

  it("filters by review status", () => {
    expect(
      filterOpportunitySubmissions(rows, { query: "", status: "pending" }).map((row) => row.id),
    ).toEqual(["pending-1"]);
  });

  it("searches titles and source details without case sensitivity", () => {
    expect(
      filterOpportunitySubmissions(rows, { query: "RADIO TANZANIA", status: "all" }).map((row) => row.id),
    ).toEqual(["approved-1"]);
  });

  it("searches review notes and trims surrounding whitespace", () => {
    expect(
      filterOpportunitySubmissions(rows, { query: "  current official source  ", status: "all" }).map((row) => row.id),
    ).toEqual(["rejected-1"]);
  });

  it("combines status and search filters and returns an empty list for no match", () => {
    expect(
      filterOpportunitySubmissions(rows, { query: "radio", status: "pending" }),
    ).toEqual([]);
  });
});


describe("buildOpportunitySubmissionQuery", () => {
  function params(options: Parameters<typeof buildOpportunitySubmissionQuery>[0]) {
    const query = buildOpportunitySubmissionQuery(options);
    return new URLSearchParams(query.slice(query.indexOf("?") + 1));
  }

  it("uses stable newest-first ordering and bounded pages", () => {
    const query = params({ page: 2, status: "pending" });
    expect(query.get("order")).toBe("created_at.desc,id.desc");
    expect(query.get("limit")).toBe(String(OPPORTUNITY_SUBMISSION_PAGE_SIZE + 1));
    expect(query.get("offset")).toBe(String(OPPORTUNITY_SUBMISSION_PAGE_SIZE * 2));
    expect(query.get("status")).toBe("eq.pending");
  });

  it("omits the status predicate for the all-status view", () => {
    expect(params({ status: "all" }).has("status")).toBe(false);
  });

  it("searches every review field on the server and escapes ILIKE wildcards", () => {
    const expression = params({ query: "  media, 50%_off*  " }).get("or") ?? "";
    expect(expression).toContain("title.ilike.");
    expect(expression).toContain("source_url.ilike.");
    expect(expression).toContain("source_evidence.ilike.");
    expect(expression).toContain("review_note.ilike.");
    // PostgREST quoted filter values escape backslashes before the SQL LIKE escapes.
    expect(expression).toContain("50\\\\%");
    expect(expression).toContain("\\\\_");
    expect(expression).toContain("\\\\*");
    expect(expression).toContain("media,");
  });

  it("trims and caps search input to 120 characters", () => {
    const longQuery = "x".repeat(150);
    const expression = params({ query: longQuery }).get("or") ?? "";
    expect(expression).toContain("x".repeat(120));
    expect(expression).not.toContain("x".repeat(121));
  });

  it("clamps negative and fractional page numbers", () => {
    expect(params({ page: -4 }).get("offset")).toBe("0");
    expect(params({ page: 1.9 }).get("offset")).toBe(String(OPPORTUNITY_SUBMISSION_PAGE_SIZE));
  });
});

describe("createOpportunitySubmissionPage", () => {
  it("returns one page and signals that another page is available", () => {
    const result = createOpportunitySubmissionPage(
      Array.from({ length: OPPORTUNITY_SUBMISSION_PAGE_SIZE + 1 }, (_, index) =>
        submission(String(index), "pending"),
      ),
    );
    expect(result.items).toHaveLength(OPPORTUNITY_SUBMISSION_PAGE_SIZE);
    expect(result.hasMore).toBe(true);
  });

  it("does not advertise another page when the result fits", () => {
    const result = createOpportunitySubmissionPage([submission("one", "pending")]);
    expect(result.items.map((row) => row.id)).toEqual(["one"]);
    expect(result.hasMore).toBe(false);
  });
});
