import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CalendarClock, Inbox, LogOut, RefreshCw, Save, ShieldCheck } from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

type EnquiryStatus = "new" | "contacted" | "quoted" | "won" | "lost" | "archived";

type Enquiry = {
  id: string;
  name: string;
  business: string;
  email: string;
  phone: string;
  service: string;
  budget: string;
  preferred_contact: string;
  description: string;
  audit_report: string;
  status: EnquiryStatus;
  follow_up_at: string | null;
  internal_notes: string;
  created_at: string;
};

type EnquiryDraft = {
  status: EnquiryStatus;
  follow_up_date: string;
  internal_notes: string;
};

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "Studio Admin | NEXTDOOR ADS" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AdminPage,
});

function dateForInput(value: string | null) {
  return value ? new Date(value).toISOString().slice(0, 10) : "";
}

function displayDate(value: string) {
  return new Intl.DateTimeFormat("en-TZ", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function AdminPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [loginSent, setLoginSent] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [access, setAccess] = useState<"signed-out" | "checking" | "admin" | "denied">("checking");
  const [rows, setRows] = useState<Enquiry[]>([]);
  const [drafts, setDrafts] = useState<Record<string, EnquiryDraft>>({});
  const [pageError, setPageError] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [loadingRows, setLoadingRows] = useState(false);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setLoginError("We could not check your sign-in session. Please refresh the page.");
      setSession(data.session);
      setAuthLoading(false);
    });
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session) {
      setAccess("signed-out");
      setRows([]);
      return;
    }

    let active = true;
    async function verifyAndLoad() {
      setAccess("checking");
      setPageError("");
      const { data: allowed, error: accessError } = await (supabase as any).rpc("is_platform_admin");
      if (!active) return;
      if (accessError || allowed !== true) {
        setAccess("denied");
        if (accessError) setPageError("Administrator access could not be verified. Please contact the platform owner.");
        return;
      }

      setAccess("admin");
      setLoadingRows(true);
      const { data, error } = await (supabase as any)
        .from("client_enquiries")
        .select("id,name,business,email,phone,service,budget,preferred_contact,description,audit_report,status,follow_up_at,internal_notes,created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (!active) return;
      setLoadingRows(false);
      if (error) {
        setPageError("We could not load enquiries. Please refresh and try again.");
        return;
      }
      setRows((data || []) as Enquiry[]);
    }

    void verifyAndLoad();
    return () => {
      active = false;
    };
  }, [session]);

  async function requestSignIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginError("");
    setLoginSent(false);
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setLoginError("Enter your administrator email address.");
      return;
    }
    const { error } = await supabase.auth.signInWithOtp({
      email: cleanEmail,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: `${window.location.origin}/admin/`,
      },
    });
    if (error) {
      setLoginError(error.message.includes("User not found")
        ? "This email does not have a Supabase account yet. Ask the project owner to set up your admin account."
        : "We could not send a sign-in link. Check the email and Supabase Auth email settings.");
      return;
    }
    setLoginSent(true);
  }

  async function signOut() {
    await supabase.auth.signOut();
    setSession(null);
    setAccess("signed-out");
    setRows([]);
  }

  function draftFor(row: Enquiry): EnquiryDraft {
    return drafts[row.id] || {
      status: row.status,
      follow_up_date: dateForInput(row.follow_up_at),
      internal_notes: row.internal_notes || "",
    };
  }

  function updateDraft(id: string, patch: Partial<EnquiryDraft>) {
    const row = rows.find((item) => item.id === id);
    if (!row) return;
    setDrafts((current) => ({
      ...current,
      [id]: { ...draftFor(row), ...patch },
    }));
  }

  async function saveEnquiry(row: Enquiry) {
    const draft = draftFor(row);
    setSavingId(row.id);
    setPageError("");
    const followUpAt = draft.follow_up_date
      ? new Date(`${draft.follow_up_date}T09:00:00`).toISOString()
      : null;
    const { error } = await (supabase as any)
      .from("client_enquiries")
      .update({
        status: draft.status,
        follow_up_at: followUpAt,
        internal_notes: draft.internal_notes,
        updated_at: new Date().toISOString(),
      })
      .eq("id", row.id);
    setSavingId(null);
    if (error) {
      setPageError("This enquiry could not be updated. Your admin permission may need to be checked.");
      return;
    }
    setRows((current) => current.map((item) => item.id === row.id
      ? { ...item, status: draft.status, follow_up_at: followUpAt, internal_notes: draft.internal_notes }
      : item));
    setDrafts((current) => {
      const next = { ...current };
      delete next[row.id];
      return next;
    });
  }

  return (
    <section className="section min-h-[70vh]">
      <div className="container max-w-6xl">
        <div className="flex flex-wrap items-start justify-between gap-5 mb-10">
          <div>
            <p className="eyebrow">Private workspace</p>
            <h1 className="section-title">Studio Enquiries</h1>
            <p className="section-copy mt-3">Manage incoming leads, update progress and schedule follow-ups.</p>
          </div>
          {session && (
            <Button variant="outline" onClick={signOut}>
              <LogOut size={16} /> Sign out
            </Button>
          )}
        </div>

        {authLoading || access === "checking" ? (
          <div className="rounded-lg border border-border p-8 text-sm text-muted-foreground">Checking secure administrator access…</div>
        ) : !session ? (
          <div className="max-w-lg rounded-xl border border-border bg-card p-7 shadow-sm">
            <div className="flex items-center gap-3 mb-5">
              <ShieldCheck className="text-primary" />
              <h2 className="text-xl font-semibold">Administrator sign-in</h2>
            </div>
            <p className="text-sm text-muted-foreground mb-6">
              Sign in with an existing Supabase administrator account. Only accounts on the platform administrator allowlist can view customer enquiries.
            </p>
            <form onSubmit={requestSignIn} className="space-y-4">
              <div className="quote-field">
                <label htmlFor="admin-email">Administrator email</label>
                <input id="admin-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
              </div>
              <Button type="submit" variant="forest" disabled={loginSent}>Send secure sign-in link</Button>
            </form>
            {loginSent && <p role="status" className="mt-4 text-sm text-primary">If this account exists, a secure sign-in link has been sent. Check your inbox.</p>}
            {loginError && <p role="alert" className="field-error mt-4">{loginError}</p>}
          </div>
        ) : access === "denied" ? (
          <div className="max-w-xl rounded-xl border border-border bg-card p-7">
            <ShieldCheck className="text-muted-foreground mb-4" />
            <h2 className="text-xl font-semibold">Administrator access not enabled</h2>
            <p className="text-sm text-muted-foreground mt-3">
              You are signed in as {session.user.email || "an authenticated user"}, but this account is not on the platform administrator allowlist. Customer enquiries remain protected.
            </p>
            {pageError && <p role="alert" className="field-error mt-4">{pageError}</p>}
            <Button variant="outline" className="mt-6" onClick={signOut}>Sign out</Button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6 rounded-lg border border-border bg-card p-4">
              <div className="flex items-center gap-3">
                <Inbox className="text-primary" />
                <div>
                  <p className="font-semibold">{rows.length} recent enquiries</p>
                  <p className="text-xs text-muted-foreground">Showing the latest 100 submissions</p>
                </div>
              </div>
              <Button variant="outline" onClick={() => window.location.reload()} disabled={loadingRows}>
                <RefreshCw size={16} /> Refresh
              </Button>
            </div>
            {pageError && <p role="alert" className="field-error mb-5">{pageError}</p>}
            {loadingRows ? (
              <p className="text-sm text-muted-foreground">Loading enquiries…</p>
            ) : rows.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-10 text-center">
                <Inbox className="mx-auto mb-3 text-muted-foreground" />
                <p className="font-semibold">No enquiries yet</p>
                <p className="text-sm text-muted-foreground mt-2">New website enquiries will appear here.</p>
              </div>
            ) : (
              <div className="space-y-5">
                {rows.map((row) => {
                  const draft = draftFor(row);
                  return (
                    <article key={row.id} className="rounded-xl border border-border bg-card p-6 shadow-sm">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <p className="eyebrow">{row.service.replace(/-/g, " ")}</p>
                          <h2 className="text-xl font-semibold">{row.business}</h2>
                          <p className="text-sm text-muted-foreground mt-1">{row.name} · {displayDate(row.created_at)}</p>
                        </div>
                        <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold capitalize">{row.status}</span>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 mt-5 text-sm">
                        <p><span className="text-muted-foreground">Email:</span> <a className="underline" href={`mailto:${row.email}`}>{row.email}</a></p>
                        <p><span className="text-muted-foreground">Phone:</span> <a className="underline" href={`tel:${row.phone}`}>{row.phone}</a></p>
                        <p><span className="text-muted-foreground">Budget:</span> {row.budget}</p>
                        <p><span className="text-muted-foreground">Preferred contact:</span> {row.preferred_contact}</p>
                      </div>
                      <div className="mt-5 rounded-lg bg-secondary/60 p-4">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Project brief</p>
                        <p className="text-sm whitespace-pre-wrap">{row.description}</p>
                      </div>
                      {row.audit_report && (
                        <details className="mt-4">
                          <summary className="cursor-pointer text-sm font-semibold">View attached AI brand audit</summary>
                          <pre className="mt-3 whitespace-pre-wrap break-words rounded-lg bg-secondary p-4 text-xs">{row.audit_report}</pre>
                        </details>
                      )}
                      <div className="grid gap-4 md:grid-cols-3 mt-6">
                        <div className="quote-field">
                          <label htmlFor={`status-${row.id}`}>Lead status</label>
                          <select id={`status-${row.id}`} value={draft.status} onChange={(event) => updateDraft(row.id, { status: event.target.value as EnquiryStatus })}>
                            <option value="new">New</option>
                            <option value="contacted">Contacted</option>
                            <option value="quoted">Quoted</option>
                            <option value="won">Won</option>
                            <option value="lost">Lost</option>
                            <option value="archived">Archived</option>
                          </select>
                        </div>
                        <div className="quote-field">
                          <label htmlFor={`followup-${row.id}`}>Follow-up date</label>
                          <input id={`followup-${row.id}`} type="date" value={draft.follow_up_date} onChange={(event) => updateDraft(row.id, { follow_up_date: event.target.value })} />
                          <span className="text-xs text-muted-foreground flex items-center gap-1"><CalendarClock size={12} /> Internal reminder only</span>
                        </div>
                        <div className="quote-field md:col-span-1">
                          <label htmlFor={`notes-${row.id}`}>Internal notes</label>
                          <textarea id={`notes-${row.id}`} rows={3} maxLength={5000} value={draft.internal_notes} onChange={(event) => updateDraft(row.id, { internal_notes: event.target.value })} placeholder="Notes for the studio team…" />
                        </div>
                      </div>
                      <div className="flex justify-end mt-4">
                        <Button variant="forest" onClick={() => void saveEnquiry(row)} disabled={savingId === row.id}>
                          <Save size={16} /> {savingId === row.id ? "Saving…" : "Save lead updates"}
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
