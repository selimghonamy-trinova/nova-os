const GRAPH = "https://graph.facebook.com/v21.0";
const DIALOG = "https://www.facebook.com/v21.0/dialog/oauth";

export function buildLoginUrl(o: { appId: string; scopes: string[]; redirectUri: string; state: string }): string {
  const p = new URLSearchParams({
    client_id: o.appId,
    redirect_uri: o.redirectUri,
    scope: o.scopes.join(","),
    state: o.state,
    response_type: "code",
  });
  return `${DIALOG}?${p.toString()}`;
}

async function getJson(url: string): Promise<any> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Meta API ${res.status}: ${await res.text()}`);
  return res.json();
}

export async function exchangeCodeForToken(o: { appId: string; appSecret: string; redirectUri: string; code: string }): Promise<{ accessToken: string; expiresIn: number }> {
  const p = new URLSearchParams({ client_id: o.appId, client_secret: o.appSecret, redirect_uri: o.redirectUri, code: o.code });
  const data = await getJson(`${GRAPH}/oauth/access_token?${p.toString()}`);
  return { accessToken: data.access_token, expiresIn: data.expires_in ?? 0 };
}

export async function exchangeForLongLived(o: { appId: string; appSecret: string; shortLivedToken: string }): Promise<{ accessToken: string; expiresIn: number }> {
  const p = new URLSearchParams({ grant_type: "fb_exchange_token", client_id: o.appId, client_secret: o.appSecret, fb_exchange_token: o.shortLivedToken });
  const data = await getJson(`${GRAPH}/oauth/access_token?${p.toString()}`);
  return { accessToken: data.access_token, expiresIn: data.expires_in ?? 0 };
}

export async function listAdAccounts(accessToken: string): Promise<{ id: string; name: string }[]> {
  const p = new URLSearchParams({ fields: "account_id,name", access_token: accessToken });
  const data = await getJson(`${GRAPH}/me/adaccounts?${p.toString()}`);
  return (data.data as { account_id: string; name: string }[]).map((a) => ({ id: a.account_id, name: a.name }));
}
