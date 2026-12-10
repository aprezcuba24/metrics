import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyStructuredResultV2,
} from "aws-lambda";
import type { ZodType } from "zod";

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

export function notFound(message = "Recurso no encontrado"): HttpError {
  return new HttpError(404, message);
}

export function conflict(message: string): HttpError {
  return new HttpError(409, message);
}

export function parseBody<T>(
  event: Pick<APIGatewayProxyEventV2, "body">,
  schema: ZodType<T>,
): T {
  if (!event.body) {
    throw new HttpError(400, "Cuerpo de petición requerido");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(event.body);
  } catch {
    throw new HttpError(400, "JSON inválido");
  }

  const result = schema.safeParse(parsed);
  if (!result.success) {
    const issue = result.error.issues[0];
    const path = issue?.path.length ? `${issue.path.join(".")}: ` : "";
    throw new HttpError(400, `${path}${issue?.message ?? "Datos inválidos"}`);
  }

  return result.data;
}

export function requirePathParam(
  event: Pick<APIGatewayProxyEventV2, "pathParameters">,
  name: string,
): string {
  const value = event.pathParameters?.[name];
  if (!value) {
    throw new HttpError(400, `Parámetro ${name} requerido`);
  }
  return value;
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

export function noContent(): APIGatewayProxyStructuredResultV2 {
  return { statusCode: 204 };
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
