/**
 * Validate the browser-safe Supabase configuration before sending credentials.
 * Only HTTPS endpoints are accepted outside local development. Service-role
 * credentials are rejected even if accidentally supplied through a public env.
 */
export function validatePublicSupabaseConfig(urlValue: string | undefined, keyValue: string | undefined): string | null {
  if (!urlValue || !keyValue) return "Nextdoor Plus is not connected yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to the app environment.";

  let url: URL;
  try {
    url = new URL(urlValue);
  } catch {
    return "Nextdoor Plus has an invalid Supabase URL configuration.";
  }

  const localHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);
  const isLocalHttp = url.protocol === "http:" && localHosts.has(url.hostname);
  if (url.protocol !== "https:" && !isLocalHttp) {
    return "Nextdoor Plus requires an HTTPS Supabase URL outside local development.";
  }
  if (!url.hostname || url.username || url.password || url.search || url.hash || (url.pathname !== "/" && url.pathname !== "")) {
    return "Nextdoor Plus has an invalid Supabase URL configuration.";
  }

  if (keyValue.startsWith("sb_secret_") || hasServiceRoleClaim(keyValue)) {
    return "A server-only Supabase credential was supplied to the browser client. Use the publishable key instead.";
  }
  return null;
}

function hasServiceRoleClaim(value: string): boolean {
  const parts = value.split(".");
  if (parts.length !== 3) return false;
  try {
    const payloadPart = parts[1];
    if (!payloadPart) return false;
    const payload = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
    const decoded = atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, "="));
    const claims = JSON.parse(decoded) as { role?: unknown };
    return claims.role === "service_role";
  } catch {
    return false;
  }
}
