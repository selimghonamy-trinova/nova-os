import { readFileSync } from "fs";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";

/** Best-effort parse of the repo-root `.env.local` (local dev only). */
function fromFile(): Record<string, string> {
  try {
    const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../");
    const content = readFileSync(resolve(root, ".env.local"), "utf-8");
    const map: Record<string, string> = {};
    for (const line of content.split("\n")) {
      const [k, ...rest] = line.split("=");
      if (k && rest.length) map[k.trim()] = rest.join("=").trim();
    }
    return map;
  } catch {
    return {};
  }
}

/**
 * Meta ad token + account id. Prefers `process.env` (works on Render/Lambda);
 * falls back to `.env.local` at the repo root for local dev. Missing → "".
 */
export function metaCreds(): { token: string; account: string } {
  let token = process.env.META_ACCESS_TOKEN || "";
  let account = process.env.META_AD_ACCOUNT_ID || "";
  if (!token || !account) {
    const file = fromFile();
    token = token || file.META_ACCESS_TOKEN || "";
    account = account || file.META_AD_ACCOUNT_ID || "";
  }
  return { token, account };
}
