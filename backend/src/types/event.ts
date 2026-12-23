import { z } from "zod";
import type { EntrySource } from "../lib/referrer.js";
import type { GoalType } from "./goal.js";

export type { EntrySource };
export type LinkEventType = "click" | "preview";

export interface LinkEvent {
  id: string;
  type: LinkEventType;
  tenantId: string;
  code: string;
  messageId: string;
  channelId: string;
  goalId: string;
  goalType: GoalType;
  active: boolean;
  ts: string;
  visitorHash: string;
  userAgent: string;
  country?: string;
  expiresAt: number;
}

export interface VisitEvent {
  id: string;
  type: "visit";
  tenantId: string;
  code: string;
  messageId: string;
  channelId: string;
  goalId: string;
  goalType: "app";
  active: boolean;
  visitorId: string;
  path?: string;
  ts: string;
  userAgent: string;
  country?: string;
  expiresAt: number;
}

export interface EntryEvent {
  id: string;
  type: "entry";
  tenantId: string;
  visitorId: string;
  path: string;
  viaMessage: boolean;
  siteKey: string;
  source: EntrySource;
  ts: string;
  userAgent: string;
  country?: string;
  expiresAt: number;
}

export interface ConversionEvent {
  id: string;
  type: "conversion";
  tenantId: string;
  code: string;
  messageId: string;
  channelId: string;
  goalId: string;
  goalType: "app";
  visitorId: string;
  name?: string;
  value?: number;
  ts: string;
  userAgent: string;
  country?: string;
  expiresAt: number;
}

export interface Attribution {
  tenantId: string;
  visitorId: string;
  code: string;
  messageId: string;
  channelId: string;
  goalId: string;
  updatedAt: string;
}

export interface GoalItem {
  id?: string;
  type?: string;
  name?: string;
}

export interface GoalEvent {
  id: string;
  type: "event" | "conversion";
  tenantId: string;
  visitorId: string;
  siteKey: string;
  name?: string;
  value?: number;
  item?: GoalItem;
  method?: string;
  orderId?: string;
  ts: string;
  userAgent: string;
  country?: string;
  expiresAt: number;
}

const goalItemSchema = z
  .object({
    id: z.string().trim().min(1).max(128).optional(),
    type: z.string().trim().min(1).max(64).optional(),
    name: z.string().trim().min(1).max(200).optional(),
  })
  .optional();

export const ingestEventSchema = z
  .object({
    type: z.enum(["visit", "conversion", "entry", "event"]),
    code: z.string().trim().min(1).max(64).optional(),
    visitorId: z.string().trim().min(1, "visitorId es requerido").max(128),
    path: z.string().trim().min(1).max(2048).optional(),
    viaMessage: z.boolean().optional(),
    site: z.string().trim().min(1).max(64).optional(),
    referrer: z.string().trim().max(2048).optional(),
    name: z.string().trim().min(1).max(100).optional(),
    value: z.number().finite().optional(),
    item: goalItemSchema,
    method: z.string().trim().min(1).max(64).optional(),
    orderId: z.string().trim().min(1).max(128).optional(),
    ts: z.string().datetime({ offset: true }).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type === "visit" && !data.code) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["code"],
        message: "code es requerido para eventos de visita",
      });
    }
    if (data.type === "entry" && !data.path) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["path"],
        message: "path es requerido para eventos de entrada",
      });
    }
    if (data.type === "event" && !data.name) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["name"],
        message: "name es requerido para eventos de objetivo",
      });
    }
  });

export type IngestEventInput = z.infer<typeof ingestEventSchema>;
