export interface CognitoConfig {
  userPoolId: string;
  clientId: string;
  region: string;
}

/** Reads NEXT_PUBLIC_COGNITO_* env; returns null unless pool + client are both set. */
export function cognitoConfig(): CognitoConfig | null {
  const userPoolId = process.env.NEXT_PUBLIC_COGNITO_USER_POOL_ID;
  const clientId = process.env.NEXT_PUBLIC_COGNITO_CLIENT_ID;
  if (!userPoolId || !clientId) return null;
  const region =
    process.env.NEXT_PUBLIC_COGNITO_REGION || userPoolId.split("_")[0] || "me-south-1";
  return { userPoolId, clientId, region };
}

export function isCognitoConfigured(): boolean {
  return cognitoConfig() !== null;
}
