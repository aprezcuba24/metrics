import type { MetricsApiClient } from "../client.js";
import type { Funnel, FunnelWindowDays, ItemsResponse } from "../types.js";

export interface FunnelStepExample {
  step: string;
  code: string;
}

export interface FunnelInstallResult {
  funnel: Funnel;
  stepExamples: FunnelStepExample[];
  install: string;
}

export interface CreateFunnelResult extends FunnelInstallResult {
  created: boolean;
  note?: string;
}

export interface CreateFunnelInput {
  goalId: string;
  name: string;
  steps: string[];
  windowDays?: FunnelWindowDays;
}

export interface UpdateFunnelInput {
  goalId: string;
  funnelId: string;
  name?: string;
  steps?: string[];
  windowDays?: FunnelWindowDays;
  active?: boolean;
}

function funnelsPath(goalId: string): string {
  return `/v1/goals/${encodeURIComponent(goalId)}/funnels`;
}

function sameSteps(left: string[], right: string[]): boolean {
  return (
    left.length === right.length &&
    left.every((step, index) => step === right[index])
  );
}

function jsString(value: string): string {
  return JSON.stringify(value);
}

export function buildStepExamples(steps: string[]): FunnelStepExample[] {
  return steps.map((step) => {
    const name = jsString(step);
    if (step === "purchase") {
      return {
        step,
        code: `window.mt?.track(${name}, { value, orderId, item })`,
      };
    }
    return {
      step,
      code: `window.mt?.event(${name}, { item })`,
    };
  });
}

export function buildFunnelInstallText(goalId: string, steps: string[]): string {
  const hasPurchase = steps.includes("purchase");
  const lines = [
    "Crear el embudo no envía eventos. Cada paso tiene que emitirse en el código con el nombre exacto.",
    "Una acción (ver, añadir al carrito, empezar el registro) se registra con window.mt?.event(name, { item }). No suma conversiones.",
    "Una conversión (alta, compra) se registra con window.mt?.track(name, { value }).",
  ];
  if (hasPurchase) {
    lines.push(
      'La compra va solo con window.mt?.track("purchase", { value, orderId, item }). orderId evita contar dos veces la misma compra.',
    );
  }
  lines.push(
    "Solo el primer paso abre un recorrido. Llegar a un paso posterior da por superados los anteriores.",
    "Los eventos anteriores a este cambio no se recalculan.",
    "Antes de añadir una llamada, comprueba que ese evento no se emite ya.",
    `Una apk envía POST /v1/events con site igual a ${goalId}.`,
    "item lleva id, type y name del producto o del artículo. No se envían datos personales.",
  );
  return lines.join(" ");
}

function withInstall(funnel: Funnel): FunnelInstallResult {
  return {
    funnel,
    stepExamples: buildStepExamples(funnel.steps),
    install: buildFunnelInstallText(funnel.goalId, funnel.steps),
  };
}

export async function listGoalFunnels(
  client: MetricsApiClient,
  goalId: string,
): Promise<ItemsResponse<Funnel>> {
  return client.request<ItemsResponse<Funnel>>(funnelsPath(goalId));
}

export async function createGoalFunnel(
  client: MetricsApiClient,
  input: CreateFunnelInput,
): Promise<CreateFunnelResult> {
  const name = input.name.trim();
  const steps = input.steps.map((step) => step.trim());
  const windowDays = input.windowDays ?? 7;

  const existing = await listGoalFunnels(client, input.goalId);
  const sameDefinition = existing.items.find(
    (funnel) =>
      sameSteps(funnel.steps, steps) && funnel.windowDays === windowDays,
  );
  if (sameDefinition) {
    return {
      ...withInstall(sameDefinition),
      created: false,
      note: sameDefinition.active
        ? undefined
        : "El embudo ya existe y está desactivado. No se reactivó; usa update_funnel con active true si quieres volver a medirlo.",
    };
  }

  const sameName = existing.items.find((funnel) => funnel.name === name);
  if (sameName) {
    throw new Error(
      `Ya existe un embudo llamado "${name}" con otra definición (id ${sameName.id}). Usa update_funnel para cambiar sus pasos o su plazo.`,
    );
  }

  const funnel = await client.request<Funnel>(funnelsPath(input.goalId), {
    method: "POST",
    body: JSON.stringify({ name, steps, windowDays }),
  });
  return { ...withInstall(funnel), created: true };
}

export async function updateGoalFunnel(
  client: MetricsApiClient,
  input: UpdateFunnelInput,
): Promise<FunnelInstallResult> {
  const existing = await listGoalFunnels(client, input.goalId);
  const current = existing.items.find((funnel) => funnel.id === input.funnelId);
  if (!current) {
    throw new Error("Embudo no encontrado");
  }

  const body = {
    name: input.name?.trim() ?? current.name,
    steps: input.steps?.map((step) => step.trim()) ?? current.steps,
    windowDays: input.windowDays ?? current.windowDays,
    active: input.active ?? current.active,
  };

  const funnel = await client.request<Funnel>(
    `${funnelsPath(input.goalId)}/${encodeURIComponent(input.funnelId)}`,
    {
      method: "PUT",
      body: JSON.stringify(body),
    },
  );
  return withInstall(funnel);
}
