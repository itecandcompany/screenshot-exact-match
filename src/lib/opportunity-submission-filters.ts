import type { OpportunitySubmission } from "@/lib/supabase/client";

export type OpportunitySubmissionStatusFilter =
  | "all"
  | OpportunitySubmission["status"];

export interface OpportunitySubmissionFilters {
  query: string;
  status: OpportunitySubmissionStatusFilter;
}

export function filterOpportunitySubmissions(
  submissions: OpportunitySubmission[],
  filters: OpportunitySubmissionFilters,
): OpportunitySubmission[] {
  const query = filters.query.trim().toLowerCase();

  return submissions.filter((submission) => {
    if (filters.status !== "all" && submission.status !== filters.status) {
      return false;
    }

    if (!query) return true;

    const searchableValues = [
      submission.title,
      submission.source_name,
      submission.source_url,
      submission.country,
      submission.region,
      submission.city,
      submission.channel,
      submission.opportunity_type,
      submission.source_evidence,
      submission.review_note,
    ];

    return searchableValues.some((value) =>
      value?.toLowerCase().includes(query),
    );
  });
}


export const OPPORTUNITY_SUBMISSION_PAGE_SIZE = 25;

export interface OpportunitySubmissionPageOptions {
  status?: OpportunitySubmissionStatusFilter;
  query?: string;
  page?: number;
}

const opportunitySubmissionSearchColumns = [
  "title",
  "source_name",
  "source_url",
  "country",
  "region",
  "city",
  "channel",
  "opportunity_type",
  "source_evidence",
  "review_note",
] as const;

const opportunitySubmissionSelect =
  "id,submitted_by,title,description,country,region,city,channel,opportunity_type,deadline,source_url,source_name,source_evidence,status,review_note,reviewed_at,published_opportunity_id,created_at";

function quotePostgrestValue(value: string): string {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function escapeIlikePattern(value: string): string {
  return value.replace(/[\\%_*]/g, "\\$&");
}

export function buildOpportunitySubmissionQuery(
  options: OpportunitySubmissionPageOptions = {},
): string {
  const page = Number.isFinite(options.page) ? Math.max(0, Math.floor(options.page ?? 0)) : 0;
  const params = new URLSearchParams({
    select: opportunitySubmissionSelect,
    order: "created_at.desc,id.desc",
    limit: String(OPPORTUNITY_SUBMISSION_PAGE_SIZE + 1),
    offset: String(page * OPPORTUNITY_SUBMISSION_PAGE_SIZE),
  });

  if (options.status && options.status !== "all") {
    params.set("status", `eq.${options.status}`);
  }

  const query = (options.query ?? "").trim().slice(0, 120);
  if (query) {
    const pattern = quotePostgrestValue(`%${escapeIlikePattern(query)}%`);
    const expression = opportunitySubmissionSearchColumns
      .map((column) => `${column}.ilike.${pattern}`)
      .join(",");
    params.set("or", `(${expression})`);
  }

  return `opportunity_submissions?${params.toString()}`;
}

export function createOpportunitySubmissionPage(
  rows: OpportunitySubmission[],
): { items: OpportunitySubmission[]; hasMore: boolean } {
  return {
    items: rows.slice(0, OPPORTUNITY_SUBMISSION_PAGE_SIZE),
    hasMore: rows.length > OPPORTUNITY_SUBMISSION_PAGE_SIZE,
  };
}
