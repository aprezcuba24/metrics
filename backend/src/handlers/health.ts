import type { APIGatewayProxyHandlerV2 } from "aws-lambda";
import { ok } from "../lib/http";

export const handler: APIGatewayProxyHandlerV2 = async () => {
  return ok({
    status: "ok",
    stage: process.env.STAGE ?? "dev",
  });
};
