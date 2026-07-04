import {
  CognitoUserPool,
  CognitoUser,
  AuthenticationDetails,
  CognitoRefreshToken,
  type CognitoUserSession,
} from "amazon-cognito-identity-js";
import { cognitoConfig } from "./config";

const ID_TOKEN = "id_token";
const REFRESH_TOKEN = "refresh_token";
const USERNAME = "cognito_username";

export class CognitoAuthError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "CognitoAuthError";
    this.code = code;
  }
}

function pool(): CognitoUserPool {
  const cfg = cognitoConfig();
  if (!cfg) throw new CognitoAuthError("NotConfigured", "Cognito is not configured");
  return new CognitoUserPool({ UserPoolId: cfg.userPoolId, ClientId: cfg.clientId });
}

function userFor(email: string): CognitoUser {
  return new CognitoUser({ Username: email, Pool: pool() });
}

function tokensFrom(session: CognitoUserSession): { idToken: string; refreshToken: string } {
  return {
    idToken: session.getIdToken().getJwtToken(),
    refreshToken: session.getRefreshToken().getToken(),
  };
}

export function storeTokens(t: { idToken: string; refreshToken: string; username: string }): void {
  localStorage.setItem(ID_TOKEN, t.idToken);
  localStorage.setItem(REFRESH_TOKEN, t.refreshToken);
  localStorage.setItem(USERNAME, t.username);
}

export function getIdToken(): string | null {
  return typeof window === "undefined" ? null : localStorage.getItem(ID_TOKEN);
}

export function getRefreshToken(): string | null {
  return typeof window === "undefined" ? null : localStorage.getItem(REFRESH_TOKEN);
}

export function clearTokens(): void {
  localStorage.removeItem(ID_TOKEN);
  localStorage.removeItem(REFRESH_TOKEN);
  localStorage.removeItem(USERNAME);
}

export function signIn(email: string, password: string): Promise<{ idToken: string; refreshToken: string }> {
  const user = userFor(email);
  const details = new AuthenticationDetails({ Username: email, Password: password });
  return new Promise((resolve, reject) => {
    user.authenticateUser(details, {
      onSuccess: (session) => {
        const t = tokensFrom(session);
        storeTokens({ ...t, username: email });
        resolve(t);
      },
      onFailure: (err) => reject(new CognitoAuthError(err.code || "AuthError", err.message || "Sign-in failed")),
    });
  });
}

export function confirmSignUp(email: string, code: string): Promise<void> {
  const user = userFor(email);
  return new Promise((resolve, reject) => {
    user.confirmRegistration(code, true, (err) => {
      if (err) return reject(new CognitoAuthError(err.code || "ConfirmError", err.message || "Confirm failed"));
      resolve();
    });
  });
}

export function resendCode(email: string): Promise<void> {
  const user = userFor(email);
  return new Promise((resolve, reject) => {
    user.resendConfirmationCode((err) => {
      if (err) {
        const code = (err as { code?: string }).code;
        return reject(new CognitoAuthError(code || "ResendError", err.message || "Resend failed"));
      }
      resolve();
    });
  });
}

export function refreshSession(): Promise<string> {
  const refreshToken = getRefreshToken();
  const username = typeof window === "undefined" ? null : localStorage.getItem(USERNAME);
  if (!refreshToken || !username) {
    return Promise.reject(new CognitoAuthError("NoRefreshToken", "No refresh token available"));
  }
  const user = userFor(username);
  return new Promise((resolve, reject) => {
    user.refreshSession(new CognitoRefreshToken({ RefreshToken: refreshToken }), (err, session) => {
      if (err || !session) {
        return reject(new CognitoAuthError(err?.code || "RefreshError", err?.message || "Refresh failed"));
      }
      const t = tokensFrom(session);
      storeTokens({ ...t, username });
      resolve(t.idToken);
    });
  });
}

export function signOutClient(): void {
  const username = typeof window === "undefined" ? null : localStorage.getItem(USERNAME);
  if (username) {
    try {
      userFor(username).signOut();
    } catch {
      /* pool may be unconfigured; ignore */
    }
  }
  clearTokens();
}
