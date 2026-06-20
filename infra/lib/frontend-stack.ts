import * as cdk from "aws-cdk-lib";
import * as amplify from "aws-cdk-lib/aws-amplify";
import { Construct } from "constructs";

interface FrontendStackProps extends cdk.StackProps {
  apiUrl: string;
  userPoolId: string;
  userPoolClientId: string;
}

export class FrontendStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: FrontendStackProps) {
    super(scope, id, props);

    const amplifyApp = new amplify.CfnApp(this, "AmplifyApp", {
      name: "nova-os-web",
      environmentVariables: [
        { name: "NEXT_PUBLIC_API_URL", value: props.apiUrl },
        {
          name: "NEXT_PUBLIC_COGNITO_USER_POOL_ID",
          value: props.userPoolId,
        },
        {
          name: "NEXT_PUBLIC_COGNITO_CLIENT_ID",
          value: props.userPoolClientId,
        },
        { name: "NEXT_PUBLIC_REGION", value: "me-south-1" },
      ],
    });

    new cdk.CfnOutput(this, "AmplifyAppId", {
      value: amplifyApp.attrAppId,
    });
  }
}
