import "source-map-support/register.js";
import * as cdk from "aws-cdk-lib";
import { NetworkStack } from "../lib/network-stack.js";
import { DataStack } from "../lib/data-stack.js";
import { AuthStack } from "../lib/auth-stack.js";
import { ApiStack } from "../lib/api-stack.js";
import { WebhookStack } from "../lib/webhook-stack.js";
import { WorkerStack } from "../lib/worker-stack.js";
import { FrontendStack } from "../lib/frontend-stack.js";

const app = new cdk.App();
const env = app.node.tryGetContext("env") || "dev";
const awsEnv = { region: "me-south-1" };

const prefix = `NovaOs-${env}`;

const network = new NetworkStack(app, `${prefix}-Network`, { env: awsEnv });

const data = new DataStack(app, `${prefix}-Data`, {
  env: awsEnv,
  vpc: network.vpc,
});

const auth = new AuthStack(app, `${prefix}-Auth`, { env: awsEnv });

const api = new ApiStack(app, `${prefix}-Api`, {
  env: awsEnv,
  vpc: network.vpc,
  database: data.database,
  rdsProxy: data.rdsProxy,
  bucket: data.bucket,
  userPool: auth.userPool,
  userPoolClient: auth.userPoolClient,
});

const webhook = new WebhookStack(app, `${prefix}-Webhook`, {
  env: awsEnv,
  vpc: network.vpc,
  rdsProxy: data.rdsProxy,
  database: data.database,
  apiLambda: api.apiLambda,
});

new WorkerStack(app, `${prefix}-Worker`, {
  env: awsEnv,
  vpc: network.vpc,
  rdsProxy: data.rdsProxy,
  database: data.database,
  bucket: data.bucket,
});

new FrontendStack(app, `${prefix}-Frontend`, {
  env: awsEnv,
  apiUrl: api.apiUrl,
  userPoolId: auth.userPool.userPoolId,
  userPoolClientId: auth.userPoolClient.userPoolClientId,
});

app.synth();
