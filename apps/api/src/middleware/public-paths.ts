/**
 * Paths under /api/* that must skip auth + org-context because they arrive
 * without our Authorization header: unauthenticated signup, and the OAuth
 * callbacks (which authenticate via a signed `state` param instead, set up in
 * the connect-flows plan). Exact-match the signup routes; prefix-match the
 * callbacks. `c.req.path` is pathname-only (Hono strips the query string
 * before this middleware sees it), so query strings never need to be
 * accounted for here.
 */
const EXACT = new Set(["/api/signup", "/api/signup/confirm"]);
const PREFIXES = [
  "/api/integrations/shopify/callback",
  "/api/integrations/meta/callback",
];

export function isPublicPath(path: string): boolean {
  if (EXACT.has(path)) return true;
  return PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
}
