import {
  CognitoIdentityProviderClient,
  SignUpCommand,
  ConfirmSignUpCommand,
  AdminUpdateUserAttributesCommand,
  AdminAddUserToGroupCommand,
  AdminDeleteUserCommand,
  AdminGetUserCommand,
  UsernameExistsException,
  UserNotFoundException,
  CodeMismatchException,
  ExpiredCodeException,
  LimitExceededException,
} from "@aws-sdk/client-cognito-identity-provider";

export { UsernameExistsException, CodeMismatchException, ExpiredCodeException, LimitExceededException };

const client = new CognitoIdentityProviderClient({ region: process.env.COGNITO_REGION });

const clientId = () => process.env.COGNITO_CLIENT_ID!;
const poolId = () => process.env.COGNITO_USER_POOL_ID!;

/** Public self-signup (web client, no secret). Returns the new user's sub. */
export async function signUp(
  email: string,
  password: string,
  firstName: string,
  lastName: string
): Promise<{ sub: string }> {
  const res = await client.send(
    new SignUpCommand({
      ClientId: clientId(),
      Username: email,
      Password: password,
      UserAttributes: [
        { Name: "email", Value: email },
        { Name: "given_name", Value: firstName },
        { Name: "family_name", Value: lastName },
      ],
    })
  );
  return { sub: res.UserSub! };
}

export async function confirmSignUp(email: string, code: string): Promise<void> {
  await client.send(
    new ConfirmSignUpCommand({ ClientId: clientId(), Username: email, ConfirmationCode: code })
  );
}

/** Backend-only: set the tenant + role custom claims the web client cannot write. */
export async function adminSetOrgAttributes(email: string, orgId: string, role: string): Promise<void> {
  await client.send(
    new AdminUpdateUserAttributesCommand({
      UserPoolId: poolId(),
      Username: email,
      UserAttributes: [
        { Name: "custom:org_id", Value: orgId },
        { Name: "custom:role", Value: role },
      ],
    })
  );
}

export async function adminAddToGroup(email: string, group: string): Promise<void> {
  await client.send(
    new AdminAddUserToGroupCommand({ UserPoolId: poolId(), Username: email, GroupName: group })
  );
}

/** Rollback helper — remove a half-provisioned user. */
export async function adminDeleteUser(email: string): Promise<void> {
  await client.send(new AdminDeleteUserCommand({ UserPoolId: poolId(), Username: email }));
}

/**
 * Precheck for signup: does a Cognito user already exist for this email?
 * Cognito's public SignUp call does NOT throw for an existing *unconfirmed*
 * user (it resends the code and returns the same sub), so callers that need
 * to detect "already signed up" must use this admin-only lookup instead.
 */
export async function adminUserExists(email: string): Promise<boolean> {
  try {
    await client.send(new AdminGetUserCommand({ UserPoolId: poolId(), Username: email }));
    return true;
  } catch (err) {
    if (err instanceof UserNotFoundException) return false;
    throw err;
  }
}
