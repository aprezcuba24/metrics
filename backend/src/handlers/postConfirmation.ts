import type { PostConfirmationTriggerEvent } from "aws-lambda";
import { setTenantAttribute } from "../services/cognito.js";
import { createTenant } from "../services/tenants.js";

export async function handler(
  event: PostConfirmationTriggerEvent,
): Promise<PostConfirmationTriggerEvent> {
  if (event.triggerSource !== "PostConfirmation_ConfirmSignUp") {
    return event;
  }

  const attributes = event.request.userAttributes;
  if (attributes["custom:tenantId"]) {
    return event;
  }

  const email = attributes.email ?? event.userName;
  const tenant = await createTenant({ email });

  await setTenantAttribute(event.userPoolId, event.userName, tenant.tenantId);
  return event;
}
