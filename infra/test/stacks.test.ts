import * as cdk from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { NetworkStack } from "../lib/network-stack.js";
import { AuthStack } from "../lib/auth-stack.js";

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
});
