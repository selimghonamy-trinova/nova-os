import { describe, it, expect, vi, beforeEach } from "vitest";

const send = vi.fn();

vi.mock("@aws-sdk/client-cognito-identity-provider", () => {
  class UsernameExistsException extends Error {}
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
    UsernameExistsException,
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
});
