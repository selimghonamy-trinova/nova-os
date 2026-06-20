import * as cdk from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as events from "aws-cdk-lib/aws-events";
import * as targets from "aws-cdk-lib/aws-events-targets";
import * as rds from "aws-cdk-lib/aws-rds";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as iam from "aws-cdk-lib/aws-iam";
import { Construct } from "constructs";

interface WorkerStackProps extends cdk.StackProps {
  vpc: ec2.IVpc;
  rdsProxy: rds.DatabaseProxy;
  database: rds.DatabaseCluster;
  bucket: s3.Bucket;
}

export class WorkerStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: WorkerStackProps) {
    super(scope, id, props);

    const workerLambda = new lambda.Function(this, "SyncWorker", {
      runtime: lambda.Runtime.NODEJS_22_X,
      handler: "index.handler",
      code: lambda.Code.fromAsset("../apps/sync-worker/dist"),
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      memorySize: 512,
      timeout: cdk.Duration.minutes(5),
      environment: {
        DATABASE_URL: `postgresql://${props.rdsProxy.endpoint}:5432/nova_os`,
        BUCKET_NAME: props.bucket.bucketName,
        NODE_OPTIONS: "--enable-source-maps",
      },
    });

    props.rdsProxy.grantConnect(workerLambda, "admin");
    props.bucket.grantReadWrite(workerLambda);
    workerLambda.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ["secretsmanager:GetSecretValue"],
        resources: [
          `arn:aws:secretsmanager:${this.region}:${this.account}:secret:nova-os/*`,
        ],
      }),
    );

    new events.Rule(this, "SyncSchedule", {
      schedule: events.Schedule.rate(cdk.Duration.minutes(15)),
      targets: [
        new targets.LambdaFunction(workerLambda, {
          event: events.RuleTargetInput.fromObject({ type: "sync" }),
        }),
      ],
    });

    new events.Rule(this, "NightlySchedule", {
      schedule: events.Schedule.cron({ hour: "0", minute: "0" }),
      targets: [
        new targets.LambdaFunction(workerLambda, {
          event: events.RuleTargetInput.fromObject({ type: "nightly" }),
        }),
      ],
    });
  }
}
