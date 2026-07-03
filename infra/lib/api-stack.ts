import * as cdk from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as apigwv2 from "aws-cdk-lib/aws-apigatewayv2";
import * as apigwv2Integrations from "aws-cdk-lib/aws-apigatewayv2-integrations";
import * as apigwv2Authorizers from "aws-cdk-lib/aws-apigatewayv2-authorizers";
import * as rds from "aws-cdk-lib/aws-rds";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as cognito from "aws-cdk-lib/aws-cognito";
import * as iam from "aws-cdk-lib/aws-iam";
import { Construct } from "constructs";

interface ApiStackProps extends cdk.StackProps {
  vpc: ec2.IVpc;
  database: rds.DatabaseCluster;
  rdsProxy: rds.DatabaseProxy;
  bucket: s3.Bucket;
  userPool: cognito.UserPool;
  userPoolClient: cognito.IUserPoolClient;
}

export class ApiStack extends cdk.Stack {
  public readonly apiLambda: lambda.Function;
  public readonly apiUrl: string;

  constructor(scope: Construct, id: string, props: ApiStackProps) {
    super(scope, id, props);

    const appBaseUrl: string | undefined = this.node.tryGetContext("appBaseUrl");
    const apiBaseUrl: string | undefined = this.node.tryGetContext("apiBaseUrl");
    if (!appBaseUrl) {
      throw new Error("Missing required CDK context 'appBaseUrl' (dashboard base URL, e.g. https://app.nova). Pass -c appBaseUrl=... or set it in cdk.json context.");
    }
    if (!apiBaseUrl) {
      throw new Error("Missing required CDK context 'apiBaseUrl' (API base URL, e.g. https://api.nova). Pass -c apiBaseUrl=... or set it in cdk.json context.");
    }

    this.apiLambda = new lambda.Function(this, "ApiLambda", {
      runtime: lambda.Runtime.NODEJS_22_X,
      handler: "index.handler",
      code: lambda.Code.fromAsset("../apps/api/dist"),
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      memorySize: 512,
      timeout: cdk.Duration.seconds(30),
      environment: {
        DATABASE_URL: `postgresql://${props.rdsProxy.endpoint}:5432/nova_os`,
        BUCKET_NAME: props.bucket.bucketName,
        NODE_OPTIONS: "--enable-source-maps",
        COGNITO_REGION: this.region,
        COGNITO_USER_POOL_ID: props.userPool.userPoolId,
        COGNITO_CLIENT_ID: props.userPoolClient.userPoolClientId,
        SHOPIFY_REDIRECT_URL: `${apiBaseUrl}/api/integrations/shopify/callback`,
        META_REDIRECT_URL: `${apiBaseUrl}/api/integrations/meta/callback`,
        API_BASE_URL: apiBaseUrl,
        APP_BASE_URL: appBaseUrl,
      },
    });

    props.rdsProxy.grantConnect(this.apiLambda, "admin");
    props.bucket.grantReadWrite(this.apiLambda);
    this.apiLambda.addToRolePolicy(
      new iam.PolicyStatement({
        actions: [
          "secretsmanager:GetSecretValue",
          "secretsmanager:CreateSecret",
          "secretsmanager:PutSecretValue",
          "secretsmanager:TagResource",
        ],
        resources: [
          `arn:aws:secretsmanager:${this.region}:${this.account}:secret:nova-os/*`,
        ],
      }),
    );
    this.apiLambda.addToRolePolicy(
      new iam.PolicyStatement({
        actions: [
          "cognito-idp:AdminUpdateUserAttributes",
          "cognito-idp:AdminAddUserToGroup",
          "cognito-idp:AdminDeleteUser",
          "cognito-idp:AdminGetUser",
        ],
        resources: [props.userPool.userPoolArn],
      }),
    );

    const httpApi = new apigwv2.HttpApi(this, "HttpApi", {
      corsPreflight: {
        allowHeaders: ["Authorization", "Content-Type"],
        allowMethods: [apigwv2.CorsHttpMethod.ANY],
        allowOrigins: ["*"],
      },
      defaultAuthorizer: new apigwv2Authorizers.HttpUserPoolAuthorizer(
        "CognitoAuth",
        props.userPool,
      ),
    });

    httpApi.addRoutes({
      path: "/api/{proxy+}",
      methods: [apigwv2.HttpMethod.ANY],
      integration: new apigwv2Integrations.HttpLambdaIntegration(
        "ApiIntegration",
        this.apiLambda,
      ),
    });

    this.apiUrl = httpApi.url!;

    new cdk.CfnOutput(this, "ApiUrl", { value: this.apiUrl });
  }
}
