/**
 * Allowed CORS origins. Localhost for dev; WEB_ORIGIN (the Vercel domain) in
 * production. Deduped so a WEB_ORIGIN equal to localhost does not appear twice.
 */
export function corsOrigins(): string[] {
  const origins = ["http://localhost:3000"];
  const web = process.env.WEB_ORIGIN;
  if (web && !origins.includes(web)) origins.push(web);
  return origins;
}
