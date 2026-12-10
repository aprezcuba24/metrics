import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyStructuredResultV2,
} from "aws-lambda";

const JSON_HEADERS = {
  "content-type": "application/json",
};

export class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export function ok<T>(
  body: T,
  statusCode = 200,
): APIGatewayProxyStructuredResultV2 {
  return {
    statusCode,
    headers: JSON_HEADERS,
    body: JSON.stringify(body),
  };
}

export function error(
  statusCode: number,
  message: string,
): APIGatewayProxyStructuredResultV2 {
  return {
    statusCode,
    headers: JSON_HEADERS,
    body: JSON.stringify({ error: message }),
  };
}

export function withErrors<E = APIGatewayProxyEventV2>(
  handler: (event: E) => Promise<APIGatewayProxyStructuredResultV2>,
): (event: E) => Promise<APIGatewayProxyStructuredResultV2> {
  return async (event: E) => {
    try {
      return await handler(event);
    } catch (err) {
      if (err instanceof HttpError) {
        return error(err.statusCode, err.message);
      }
      console.error("Unhandled error", err);
      return error(500, "Internal server error");
    }
  };
}
