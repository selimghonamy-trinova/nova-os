import { describe, it, expect, vi, beforeEach } from "vitest";

const send = vi.fn();
vi.mock("@aws-sdk/client-secrets-manager", () => {
  class ResourceExistsException extends Error {
    name = "ResourceExistsException";
  }
  return {
    SecretsManagerClient: class {
      send = send;
    },
    CreateSecretCommand: class {
      constructor(public input: unknown) {}
    },
    PutSecretValueCommand: class {
      constructor(public input: unknown) {}
    },
    GetSecretValueCommand: class {
      constructor(public input: unknown) {}
    },
    ResourceExistsException,
  };
});

const ARN = "arn:aws:secretsmanager:me-south-1:123:secret:nova-os/org-1/shopify-abc";

async function load() {
  return import("../secrets.js");
}

beforeEach(() => {
  send.mockReset();
});

describe("putOrgSecret", () => {
  it("creates a new secret with the right name + tags and returns the ARN", async () => {
    send.mockResolvedValueOnce({ ARN });
    const { putOrgSecret } = await load();
    const arn = await putOrgSecret("org-1", "shopify", "token-value");
    expect(arn).toBe(ARN);
    const cmd = send.mock.calls[0][0] as { input: any };
    expect(cmd.input.Name).toBe("nova-os/org-1/shopify");
    expect(cmd.input.SecretString).toBe("token-value");
    expect(cmd.input.Tags).toEqual(
      expect.arrayContaining([
        { Key: "org_id", Value: "org-1" },
        { Key: "provider", Value: "shopify" },
      ])
    );
  });

  it("falls back to PutSecretValue when the secret already exists", async () => {
    const { ResourceExistsException } = await import("@aws-sdk/client-secrets-manager");
    send.mockRejectedValueOnce(new (ResourceExistsException as any)("exists"));
    send.mockResolvedValueOnce({ ARN });
    const { putOrgSecret } = await load();
    const arn = await putOrgSecret("org-1", "shopify", "token-value");
    expect(arn).toBe(ARN);
    const putCmd = send.mock.calls[1][0] as { input: any };
    expect(putCmd.input.SecretId).toBe("nova-os/org-1/shopify");
    expect(putCmd.input.SecretString).toBe("token-value");
  });
});

describe("getSecret / getPlatformSecretJson", () => {
  it("getSecret returns the SecretString", async () => {
    send.mockResolvedValueOnce({ SecretString: "raw-key" });
    const { getSecret } = await load();
    expect(await getSecret(ARN)).toBe("raw-key");
  });

  it("getPlatformSecretJson parses JSON by platform name", async () => {
    send.mockResolvedValueOnce({ SecretString: JSON.stringify({ clientId: "abc", clientSecret: "xyz" }) });
    const { getPlatformSecretJson } = await load();
    const v = await getPlatformSecretJson<{ clientId: string; clientSecret: string }>("shopify-app");
    expect(v).toEqual({ clientId: "abc", clientSecret: "xyz" });
    const cmd = send.mock.calls[0][0] as { input: any };
    expect(cmd.input.SecretId).toBe("nova-os/platform/shopify-app");
  });
});
