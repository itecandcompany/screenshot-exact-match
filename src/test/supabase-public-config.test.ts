import { describe, expect, it } from "vitest";
import { validatePublicSupabaseConfig } from "@/lib/supabase/public-config";

const anonJwt = (role: string) => {
  const encode = (value: string) => btoa(value).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  return `header.${encode(JSON.stringify({ role }))}.signature`;
};

describe("browser Supabase configuration", () => {
  it("accepts an HTTPS project URL and a publishable key", () => {
    expect(validatePublicSupabaseConfig("https://project.supabase.co", "sb_publishable_example")).toBeNull();
  });

  it("allows HTTP only for local development", () => {
    expect(validatePublicSupabaseConfig("http://localhost:54321", "anon-key")).toBeNull();
    expect(validatePublicSupabaseConfig("http://project.supabase.co", "anon-key")).toContain("HTTPS");
  });

  it.each(["javascript:alert(1)", "https://user:pass@project.supabase.co", "https://project.supabase.co?x=1", "https://project.supabase.co/path"])(
    "rejects unsafe project URLs: %s",
    (url) => expect(validatePublicSupabaseConfig(url, "anon-key")).not.toBeNull(),
  );

  it("rejects missing configuration", () => {
    expect(validatePublicSupabaseConfig(undefined, "key")).toContain("not connected");
    expect(validatePublicSupabaseConfig("https://project.supabase.co", undefined)).toContain("not connected");
  });

  it("rejects secret API keys and service-role JWTs", () => {
    expect(validatePublicSupabaseConfig("https://project.supabase.co", "sb_secret_do_not_use")).toContain("server-only");
    expect(validatePublicSupabaseConfig("https://project.supabase.co", anonJwt("service_role"))).toContain("server-only");
  });

  it("continues to accept legacy anon JWTs during key rotation", () => {
    expect(validatePublicSupabaseConfig("https://project.supabase.co", anonJwt("anon"))).toBeNull();
  });
});
