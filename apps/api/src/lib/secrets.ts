import {
  SecretsManagerClient,
  CreateSecretCommand,
  PutSecretValueCommand,
  GetSecretValueCommand,
  ResourceExistsException,
} from "@aws-sdk/client-secrets-manager";

const client = new SecretsManagerClient({});

export type SecretProvider = "shopify" | "meta" | "bosta";

function orgSecretName(orgId: string, provider: SecretProvider): string {
  return `nova-os/${orgId}/${provider}`;
}

/** Create (or update if it already exists) a per-tenant secret; returns its ARN. */
export async function putOrgSecret(
  orgId: string,
  provider: SecretProvider,
  value: string
): Promise<string> {
  const Name = orgSecretName(orgId, provider);
  try {
    const res = await client.send(
      new CreateSecretCommand({
        Name,
        SecretString: value,
        Tags: [
          { Key: "org_id", Value: orgId },
          { Key: "provider", Value: provider },
        ],
      })
    );
    return res.ARN!;
  } catch (err) {
    if (err instanceof ResourceExistsException) {
      const res = await client.send(
        new PutSecretValueCommand({ SecretId: Name, SecretString: value })
      );
      return res.ARN!;
    }
    throw err;
  }
}

/** Read a secret's raw string value by name or ARN. */
export async function getSecret(secretId: string): Promise<string> {
  const res = await client.send(new GetSecretValueCommand({ SecretId: secretId }));
  if (!res.SecretString) throw new Error(`Secret ${secretId} has no string value`);
  return res.SecretString;
}

/** Read + JSON-parse a platform secret (`nova-os/platform/<name>`). */
export async function getPlatformSecretJson<T>(name: string): Promise<T> {
  const raw = await getSecret(`nova-os/platform/${name}`);
  return JSON.parse(raw) as T;
}
