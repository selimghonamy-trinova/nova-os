import { describe, it, expect, vi, beforeEach } from "vitest";

const send = vi.fn();

vi.mock("@aws-sdk/client-cognito-identity-provider", () => {
  class UsernameExistsException extends Error {}
  class UserNotFoundException extends Error {}
  class CodeMismatchException extends Error {}
  class ExpiredCodeException extends Error {}
  class LimitExceededException extends Error {}
  return {
    // NOTE: vitest 4 requires `function`/`class` (not arrow functions) for vi.fn()
    // implementations that are invoked with `new` — cognito-admin.ts constructs
    // the client and every command with `new`, so arrow-function mocks throw
    // "is not a constructor". Same input/output shape as the brief, just
    // constructor-safe.
    CognitoIdentityProviderClient: vi.fn(function () {
      return { send };
    }),
    SignUpCommand: vi.fn(function (input) {
      return { __type: "SignUp", input };
    }),
    ConfirmSignUpCommand: vi.fn(function (input) {
      return { __type: "ConfirmSignUp", input };
    }),
    AdminUpdateUserAttributesCommand: vi.fn(function (input) {
      return { __type: "AdminUpdate", input };
    }),
    AdminAddUserToGroupCommand: vi.fn(function (input) {
      return { __type: "AdminAddGroup", input };
    }),
    AdminDeleteUserCommand: vi.fn(function (input) {
      return { __type: "AdminDelete", input };
    }),
    AdminGetUserCommand: vi.fn(function (input) {
      return { __type: "AdminGetUser", input };
    }),
    UsernameExistsException,
    UserNotFoundException,
    CodeMismatchException,
    ExpiredCodeException,
    LimitExceededException,
  };
});

async function load() {
  process.env.COGNITO_CLIENT_ID = "client-abc";
  process.env.COGNITO_USER_POOL_ID = "pool-xyz";
  process.env.COGNITO_REGION = "me-south-1";
  return import("../cognito-admin.js");
}

beforeEach(() => send.mockReset());

describe("cognito-admin", () => {
  it("signUp passes client id, email username, and name attributes; returns sub", async () => {
    send.mockResolvedValueOnce({ UserSub: "sub-123" });
    const { signUp } = await load();
    const res = await signUp("owner@x.com", "Pw!12345", "Ada", "Lovelace");
    expect(res).toEqual({ sub: "sub-123" });
    const cmd = send.mock.calls[0][0];
    expect(cmd.__type).toBe("SignUp");
    expect(cmd.input.ClientId).toBe("client-abc");
    expect(cmd.input.Username).toBe("owner@x.com");
    expect(cmd.input.Password).toBe("Pw!12345");
    expect(cmd.input.UserAttributes).toEqual(
      expect.arrayContaining([
        { Name: "email", Value: "owner@x.com" },
        { Name: "given_name", Value: "Ada" },
        { Name: "family_name", Value: "Lovelace" },
      ])
    );
  });

  it("adminSetOrgAttributes writes custom:org_id + custom:role on the pool", async () => {
    send.mockResolvedValueOnce({});
    const { adminSetOrgAttributes } = await load();
    await adminSetOrgAttributes("owner@x.com", "org-1", "owner");
    const cmd = send.mock.calls[0][0];
    expect(cmd.__type).toBe("AdminUpdate");
    expect(cmd.input.UserPoolId).toBe("pool-xyz");
    expect(cmd.input.Username).toBe("owner@x.com");
    expect(cmd.input.UserAttributes).toEqual(
      expect.arrayContaining([
        { Name: "custom:org_id", Value: "org-1" },
        { Name: "custom:role", Value: "owner" },
      ])
    );
  });

  it("adminAddToGroup + adminDeleteUser target the pool by email username", async () => {
    send.mockResolvedValue({});
    const { adminAddToGroup, adminDeleteUser } = await load();
    await adminAddToGroup("owner@x.com", "owner");
    await adminDeleteUser("owner@x.com");
    expect(send.mock.calls[0][0].input).toMatchObject({ UserPoolId: "pool-xyz", Username: "owner@x.com", GroupName: "owner" });
    expect(send.mock.calls[1][0].input).toMatchObject({ UserPoolId: "pool-xyz", Username: "owner@x.com" });
  });

  it("confirmSignUp passes client id, email, and code", async () => {
    send.mockResolvedValueOnce({});
    const { confirmSignUp } = await load();
    await confirmSignUp("owner@x.com", "123456");
    expect(send.mock.calls[0][0].input).toMatchObject({ ClientId: "client-abc", Username: "owner@x.com", ConfirmationCode: "123456" });
  });

  it("adminUserExists returns true when AdminGetUser resolves", async () => {
    send.mockResolvedValueOnce({ Username: "owner@x.com" });
    const { adminUserExists } = await load();
    const exists = await adminUserExists("owner@x.com");
    expect(exists).toBe(true);
    const cmd = send.mock.calls[0][0];
    expect(cmd.__type).toBe("AdminGetUser");
    expect(cmd.input).toMatchObject({ UserPoolId: "pool-xyz", Username: "owner@x.com" });
  });

  it("adminUserExists returns false when AdminGetUser throws UserNotFoundException", async () => {
    // Cast to `any`: this resolves to the mocked module at runtime (a plain
    // `class UserNotFoundException extends Error {}`), but tsc still
    // typechecks the import against the real SDK's declared constructor
    // shape (`ExceptionOptionType<...>`), which a bare string doesn't
    // satisfy. The `instanceof` check in adminUserExists only cares that
    // this is the same class reference as the mock, not its declared type.
    const { UserNotFoundException } = (await import(
      "@aws-sdk/client-cognito-identity-provider"
    )) as any;
    send.mockRejectedValueOnce(new UserNotFoundException("not found"));
    const { adminUserExists } = await load();
    const exists = await adminUserExists("nobody@x.com");
    expect(exists).toBe(false);
  });

  it("adminUserExists rethrows non-UserNotFoundException errors", async () => {
    send.mockRejectedValueOnce(new Error("network blip"));
    const { adminUserExists } = await load();
    await expect(adminUserExists("owner@x.com")).rejects.toThrow("network blip");
  });
});
