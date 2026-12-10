import type { ZodType } from "zod";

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

export function parseBody<T>(raw: string | undefined, schema: ZodType<T>): T {
  if (!raw) {
    throw new HttpError(400, "Cuerpo de petición requerido");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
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
