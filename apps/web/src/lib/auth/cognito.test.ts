import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

// Environment compat shim (not part of the test logic below): some Node
// versions ship a native `localStorage` global that exists before vitest's
// jsdom environment initializes. Vitest's jsdom environment setup skips
// re-installing `localStorage` on the global scope when a same-named global
// already exists, leaving Node's stub (no working `setItem`/`clear` without
// `--localstorage-file`) in place instead of jsdom's real Web Storage. This
// repoints `localStorage` at jsdom's real implementation so this suite's
// localStorage calls behave as expected. No-op where the clash doesn't exist.
const jsdomWindow = (globalThis as unknown as { jsdom?: { window: Window } }).jsdom?.window;
if (jsdomWindow?.localStorage && globalThis.localStorage !== jsdomWindow.localStorage) {
  Object.defineProperty(globalThis, "localStorage", {
    get: () => jsdomWindow.localStorage,
    configurable: true,
  });
}

// Mock the SDK BEFORE importing the module under test.
const authenticateUser = vi.fn();
const confirmRegistration = vi.fn();
const resendConfirmationCode = vi.fn();
const refreshSessionFn = vi.fn();

vi.mock("amazon-cognito-identity-js", () => {
  class CognitoUserPool {
    constructor(public data: unknown) {}
  }
  class CognitoUser {
    constructor(public data: { Username: string; Pool: unknown }) {}
    authenticateUser = authenticateUser;
    confirmRegistration = confirmRegistration;
    resendConfirmationCode = resendConfirmationCode;
    refreshSession = refreshSessionFn;
  }
  class AuthenticationDetails {
    constructor(public data: unknown) {}
  }
  class CognitoRefreshToken {
    constructor(public data: { RefreshToken: string }) {}
  }
  return { CognitoUserPool, CognitoUser, AuthenticationDetails, CognitoRefreshToken };
});

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_COGNITO_USER_POOL_ID", "me-south-1_abc");
  vi.stubEnv("NEXT_PUBLIC_COGNITO_CLIENT_ID", "clientid123");
  vi.stubEnv("NEXT_PUBLIC_COGNITO_REGION", "me-south-1");
  localStorage.clear();
  vi.clearAllMocks();
});
afterEach(() => vi.unstubAllEnvs());

function fakeSession() {
  return {
    getIdToken: () => ({ getJwtToken: () => "id.jwt.token" }),
    getRefreshToken: () => ({ getToken: () => "refresh.token" }),
  };
}

describe("cognito service", () => {
  it("signIn resolves tokens and stores them", async () => {
    authenticateUser.mockImplementation((_details, callbacks) => callbacks.onSuccess(fakeSession()));
    const { signIn, getIdToken, getRefreshToken } = await import("./cognito");
    const res = await signIn("o@x.com", "pw");
    expect(res).toEqual({ idToken: "id.jwt.token", refreshToken: "refresh.token" });
    expect(getIdToken()).toBe("id.jwt.token");
    expect(getRefreshToken()).toBe("refresh.token");
    expect(localStorage.getItem("cognito_username")).toBe("o@x.com");
  });

  it("signIn rejects with a coded error on failure", async () => {
    authenticateUser.mockImplementation((_details, callbacks) =>
      callbacks.onFailure({ code: "NotAuthorizedException", message: "bad" }),
    );
    const { signIn } = await import("./cognito");
    await expect(signIn("o@x.com", "wrong")).rejects.toMatchObject({ code: "NotAuthorizedException" });
  });

  it("confirmSignUp resolves on success", async () => {
    confirmRegistration.mockImplementation((_code, _force, cb) => cb(null, "SUCCESS"));
    const { confirmSignUp } = await import("./cognito");
    await expect(confirmSignUp("o@x.com", "123456")).resolves.toBeUndefined();
  });

  it("confirmSignUp rejects with a coded error", async () => {
    confirmRegistration.mockImplementation((_code, _force, cb) =>
      cb({ code: "CodeMismatchException", message: "no" }, null),
    );
    const { confirmSignUp } = await import("./cognito");
    await expect(confirmSignUp("o@x.com", "000000")).rejects.toMatchObject({ code: "CodeMismatchException" });
  });

  it("refreshSession refreshes using stored refresh token + username", async () => {
    localStorage.setItem("id_token", "old");
    localStorage.setItem("refresh_token", "refresh.token");
    localStorage.setItem("cognito_username", "o@x.com");
    refreshSessionFn.mockImplementation((_token, cb) => cb(null, fakeSession()));
    const { refreshSession, getIdToken } = await import("./cognito");
    const next = await refreshSession();
    expect(next).toBe("id.jwt.token");
    expect(getIdToken()).toBe("id.jwt.token");
  });

  it("refreshSession throws when no refresh token is stored", async () => {
    const { refreshSession } = await import("./cognito");
    await expect(refreshSession()).rejects.toBeInstanceOf(Error);
  });

  it("clearTokens removes all three keys", async () => {
    localStorage.setItem("id_token", "a");
    localStorage.setItem("refresh_token", "b");
    localStorage.setItem("cognito_username", "c");
    const { clearTokens } = await import("./cognito");
    clearTokens();
    expect(localStorage.getItem("id_token")).toBeNull();
    expect(localStorage.getItem("refresh_token")).toBeNull();
    expect(localStorage.getItem("cognito_username")).toBeNull();
  });
});
