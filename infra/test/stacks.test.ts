import { existsSync } from "node:fs";
import { resolve } from "node:path";
import * as cdk from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";
import { NetworkStack } from "../lib/network-stack.js";
import { DataStack } from "../lib/data-stack.js";
import { AuthStack } from "../lib/auth-stack.js";
import { ApiStack } from "../lib/api-stack.js";

const awsEnv = { account: "123", region: "me-south-1" };

// ApiStack's lambda.Code.fromAsset("../apps/api/dist") is resolved by CDK
// relative to the process CWD (the `infra/` package dir under
// `pnpm --filter infra test` / turbo), i.e. `<repo>/apps/api/dist`.
// `apps/api/dist` is gitignored and not built by `turbo typecheck`/`turbo
// test` (infra doesn't declare apps/api as a workspace dep), so on a clean
// CI checkout it won't exist and CDK's AssetStaging would statSync-throw at
// synth time. Resolve via __dirname (this file's own location) rather than
// CWD so the check is robust no matter where jest is invoked from.
const API_DIST_PATH = resolve(__dirname, "../../apps/api/dist");
const hasApiDist = existsSync(API_DIST_PATH);

function apiTemplate(): Template {
  const app = new cdk.App({ context: { appBaseUrl: "https://app.test.example", apiBaseUrl: "https://api.test.example" } });
  const network = new NetworkStack(app, "TestNetwork2", { env: awsEnv });
  const data = new DataStack(app, "TestData", { env: awsEnv, vpc: network.vpc });
  const auth = new AuthStack(app, "TestAuth2", { env: awsEnv });
  const api = new ApiStack(app, "TestApi", {
    env: awsEnv,
    vpc: network.vpc,
    database: data.database,
    rdsProxy: data.rdsProxy,
    bucket: data.bucket,
    userPool: auth.userPool,
    userPoolClient: auth.userPoolClient,
  });
  return Template.fromStack(api);
}

describe("CDK Stacks", () => {
  test("NetworkStack creates a VPC", () => {
    const app = new cdk.App();
    const stack = new NetworkStack(app, "TestNetwork");
    const template = Template.fromStack(stack);
    template.resourceCountIs("AWS::EC2::VPC", 1);
  });

  test("AuthStack creates Cognito User Pool with 4 groups", () => {
    const app = new cdk.App();
    const stack = new AuthStack(app, "TestAuth");
    const template = Template.fromStack(stack);
    template.resourceCountIs("AWS::Cognito::UserPool", 1);
    template.resourceCountIs("AWS::Cognito::UserPoolGroup", 4);
    template.resourceCountIs("AWS::Cognito::UserPoolClient", 1);
  });

  it("AuthStack enables self-signup with email auto-verify", () => {
    const app = new cdk.App();
    const stack = new AuthStack(app, "TestAuth", { env: { account: "123", region: "me-south-1" } });
    const t = Template.fromStack(stack);
    t.hasResourceProperties("AWS::Cognito::UserPool", {
      AdminCreateUserConfig: { AllowAdminCreateUserOnly: false },
      AutoVerifiedAttributes: ["email"],
    });
  });

  it("AuthStack outputs the user pool id and region for the web client", () => {
    const app = new cdk.App();
    const stack = new AuthStack(app, "TestAuthOut", { env: { account: "123", region: "me-south-1" } });
    const t = Template.fromStack(stack);
    const outputs = t.findOutputs("*");
    const keys = Object.keys(outputs);
    expect(keys).toContain("UserPoolIdOut");
    expect(keys).toContain("CognitoRegionOut");
  });

  if (!hasApiDist) {
    console.warn(
      `[stacks.test.ts] Skipping ApiStack synth test: ${API_DIST_PATH} not found. ` +
        "Run `pnpm --filter @nova-os/api build` to generate it before this test can run.",
    );
  }

  (hasApiDist ? it : it.skip)("ApiStack grants Secrets Manager write on nova-os/* secrets", () => {
    const t = apiTemplate();
    t.hasResourceProperties("AWS::IAM::Policy", {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: Match.arrayWith(["secretsmanager:CreateSecret", "secretsmanager:PutSecretValue"]),
          }),
        ]),
      },
    });
  });

  (hasApiDist ? it : it.skip)("ApiStack grants Cognito admin actions on the user pool", () => {
    const t = apiTemplate();
    t.hasResourceProperties("AWS::IAM::Policy", {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: Match.arrayWith([
              "cognito-idp:AdminUpdateUserAttributes",
              "cognito-idp:AdminAddUserToGroup",
              "cognito-idp:AdminDeleteUser",
              "cognito-idp:AdminGetUser",
            ]),
          }),
        ]),
      },
    });
  });

  (hasApiDist ? it : it.skip)("ApiStack sets the connect-flow config env on the API Lambda", () => {
    const t = apiTemplate();
    t.hasResourceProperties("AWS::Lambda::Function", {
      Environment: {
        Variables: Match.objectLike({
          SHOPIFY_REDIRECT_URL: Match.anyValue(),
          META_REDIRECT_URL: Match.anyValue(),
          API_BASE_URL: Match.anyValue(),
          APP_BASE_URL: Match.anyValue(),
        }),
      },
    });
  });
});
