import * as cdk from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as sqs from "aws-cdk-lib/aws-sqs";
import * as apigwv2 from "aws-cdk-lib/aws-apigatewayv2";
import * as apigwv2Integrations from "aws-cdk-lib/aws-apigatewayv2-integrations";
import * as lambdaEventSources from "aws-cdk-lib/aws-lambda-event-sources";
import * as rds from "aws-cdk-lib/aws-rds";
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
import * as cloudwatchActions from "aws-cdk-lib/aws-cloudwatch-actions";
import * as sns from "aws-cdk-lib/aws-sns";
import { Construct } from "constructs";

interface WebhookStackProps extends cdk.StackProps {
  vpc: ec2.IVpc;
  rdsProxy: rds.DatabaseProxy;
  database: rds.DatabaseCluster;
  apiLambda: lambda.Function;
}

export class WebhookStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: WebhookStackProps) {
    super(scope, id, props);

    const dlq = new sqs.Queue(this, "WebhookDlq", {
      retentionPeriod: cdk.Duration.days(14),
    });

    const queue = new sqs.Queue(this, "WebhookQueue", {
      visibilityTimeout: cdk.Duration.seconds(60),
      deadLetterQueue: { queue: dlq, maxReceiveCount: 3 },
    });

    const webhookLambda = new lambda.Function(this, "WebhookLambda", {
      runtime: lambda.Runtime.NODEJS_22_X,
      handler: "index.handler",
      code: lambda.Code.fromAsset("../apps/webhooks/dist"),
      memorySize: 256,
      timeout: cdk.Duration.seconds(5),
      environment: {
        QUEUE_URL: queue.queueUrl,
        NODE_OPTIONS: "--enable-source-maps",
      },
    });

    queue.grantSendMessages(webhookLambda);

    props.apiLambda.addEventSource(
      new lambdaEventSources.SqsEventSource(queue, { batchSize: 1 }),
    );

    const webhookApi = new apigwv2.HttpApi(this, "WebhookApi");
    webhookApi.addRoutes({
      path: "/webhooks/{proxy+}",
      methods: [apigwv2.HttpMethod.POST],
      integration: new apigwv2Integrations.HttpLambdaIntegration(
        "WebhookIntegration",
        webhookLambda,
      ),
    });

    const alertTopic = new sns.Topic(this, "DlqAlertTopic");
    const alarm = new cloudwatch.Alarm(this, "DlqAlarm", {
      metric: dlq.metricApproximateNumberOfMessagesVisible(),
      threshold: 1,
      evaluationPeriods: 1,
      comparisonOperator:
        cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
    });
    alarm.addAlarmAction(new cloudwatchActions.SnsAction(alertTopic));

    new cdk.CfnOutput(this, "WebhookUrl", { value: webhookApi.url! });
  }
}
