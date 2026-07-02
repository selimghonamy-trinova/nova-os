import * as cdk from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";
import { NetworkStack } from "../lib/network-stack.js";
import { DataStack } from "../lib/data-stack.js";
import { AuthStack } from "../lib/auth-stack.js";
import { ApiStack } from "../lib/api-stack.js";

const awsEnv = { account: "123", region: "me-south-1" };

function apiTemplate(): Template {
  const app = new cdk.App();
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

  it("ApiStack grants Secrets Manager write on nova-os/* secrets", () => {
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
});
