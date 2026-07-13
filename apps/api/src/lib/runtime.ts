/**
 * True in production. Explicit APP_ENV wins; otherwise fall back to the legacy
 * Lambda-name heuristic so existing Lambda deploys keep working unchanged.
 */
export function isProd(): boolean {
  const appEnv = process.env.APP_ENV;
  if (appEnv) return appEnv === "production";
  return !!process.env.AWS_LAMBDA_FUNCTION_NAME;
}
