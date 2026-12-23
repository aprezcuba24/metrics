import { TransactionCanceledException } from "@aws-sdk/client-dynamodb";
import {
  BatchGetCommand,
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import { docClient, getTableName } from "../lib/dynamo.js";
import {
  STATS_DIM_PREFIX,
  STATS_EVENT_DAY_PREFIX,
  STATS_ITEM_DAY_PREFIX,
  STATS_PAGE_DAY_PREFIX,
  funnelDayPrefix,
  funnelDaySk,
  funnelItemDayPrefix,
  funnelItemDaySk,
  goalEventDaySk,
  goalFunnelStatsPk,
  goalItemDaySk,
  journeySk,
  linkEventsPk,
  pageDaySk,
  pagesStatsPk,
  siteStatsPk,
  statsDimSk,
  statsHourSk,
  statsTotalSk,
  visitorSk,
} from "../lib/keys.js";
import { UNKNOWN_SITE_KEY } from "../lib/site.js";
import type {
  DimensionRecord,
  FunnelJourney,
  FunnelProgressWrite,
  GoalDayIncrement,
  GoalDayItem,
  HourlyBucket,
  LinkTotalRecord,
  PageDayIncrement,
  PageDaySource,
  StatsDimensionName,
  StatsIncrement,
} from "../types/stats.js";

const SOURCE_COUNTER: Partial<Record<PageDaySource, string>> = {
  message: "viaMessage",
  google: "google",
  ai: "ai",
  referral: "referral",
};

export type ApplyIncrementResult =
  | "applied"
  | "already_aggregated"
  | "visitor_exists";

export interface ApplyIncrementOptions {
  includeVisitor: boolean;
  nowIso: string;
}

function counterValues(inc: StatsIncrement, uniqueVisitors: number) {
  return {
    ":clicks": inc.clicks,
    ":previews": inc.previews,
    ":visits": inc.visits,
    ":uniqueVisitors": uniqueVisitors,
    ":conversions": inc.conversions,
    ":conversionValue": inc.conversionValue,
  };
}

function buildTotalUpdate(
  tableName: string,
  pk: string,
  inc: StatsIncrement,
  uniqueVisitors: number,
) {
  const setParts = [
    "tenantId = if_not_exists(tenantId, :tenantId)",
    "code = if_not_exists(code, :code)",
    "messageId = if_not_exists(messageId, :messageId)",
    "channelId = if_not_exists(channelId, :channelId)",
    "goalId = if_not_exists(goalId, :goalId)",
    "goalType = if_not_exists(goalType, :goalType)",
  ];

  const values: Record<string, unknown> = {
    ":tenantId": inc.tenantId,
    ":code": inc.code,
    ":messageId": inc.messageId,
    ":channelId": inc.channelId,
    ":goalId": inc.goalId,
    ":goalType": inc.goalType,
    ...counterValues(inc, uniqueVisitors),
  };

  if (inc.setsFirstEventAt) {
    setParts.push("firstEventAt = if_not_exists(firstEventAt, :ts)");
    values[":ts"] = inc.ts;
  }

  return {
    Update: {
      TableName: tableName,
      Key: { PK: pk, SK: statsTotalSk() },
      UpdateExpression:
        `SET ${setParts.join(", ")} ` +
        "ADD clicks :clicks, previews :previews, visits :visits, " +
        "uniqueVisitors :uniqueVisitors, conversions :conversions, " +
        "conversionValue :conversionValue",
      ExpressionAttributeValues: values,
    },
  };
}

function buildHourUpdate(
  tableName: string,
  pk: string,
  inc: StatsIncrement,
  uniqueVisitors: number,
) {
  return {
    Update: {
      TableName: tableName,
      Key: { PK: pk, SK: statsHourSk(inc.hour) },
      UpdateExpression:
        "SET tenantId = if_not_exists(tenantId, :tenantId), " +
        "code = if_not_exists(code, :code), " +
        "#h = if_not_exists(#h, :hour) " +
        "ADD clicks :clicks, previews :previews, visits :visits, " +
        "uniqueVisitors :uniqueVisitors, conversions :conversions, " +
        "conversionValue :conversionValue",
      ExpressionAttributeNames: { "#h": "hour" },
      ExpressionAttributeValues: {
        ":tenantId": inc.tenantId,
        ":code": inc.code,
        ":hour": inc.hour,
        ...counterValues(inc, uniqueVisitors),
      },
    },
  };
}

function buildDimensionUpdates(
  tableName: string,
  pk: string,
  inc: StatsIncrement,
) {
  if (!inc.dimensions) {
    return [];
  }
  const entries: Array<[StatsDimensionName, string]> = [
    ["device", inc.dimensions.device],
    ["os", inc.dimensions.os],
    ["country", inc.dimensions.country],
  ];
  if (inc.dimensions.page) {
    entries.push(["page", inc.dimensions.page]);
  }

  return entries.map(([dimension, value]) => ({
    Update: {
      TableName: tableName,
      Key: { PK: pk, SK: statsDimSk(dimension, value) },
      UpdateExpression:
        "SET tenantId = if_not_exists(tenantId, :tenantId), " +
        "code = if_not_exists(code, :code), " +
        "#dim = if_not_exists(#dim, :dim), " +
        "#val = if_not_exists(#val, :val) " +
        "ADD #cnt :one",
      ExpressionAttributeNames: {
        "#dim": "dimension",
        "#val": "value",
        "#cnt": "count",
      },
      ExpressionAttributeValues: {
        ":tenantId": inc.tenantId,
        ":code": inc.code,
        ":dim": dimension,
        ":val": value,
        ":one": 1,
      },
    },
  }));
}

export async function applyStatsIncrement(
  inc: StatsIncrement,
  options: ApplyIncrementOptions,
): Promise<ApplyIncrementResult> {
  const tableName = getTableName();
  const pk = linkEventsPk(inc.tenantId, inc.code);
  const hasVisitorPut = Boolean(options.includeVisitor && inc.visitorKey);
  const uniqueVisitors = hasVisitorPut ? 1 : 0;

  const transactItems: NonNullable<
    ConstructorParameters<typeof TransactWriteCommand>[0]["TransactItems"]
  > = [
    {
      Update: {
        TableName: tableName,
        Key: { PK: inc.eventPk, SK: inc.eventSk },
        UpdateExpression: "SET aggregatedAt = :now",
        ConditionExpression:
          "attribute_exists(PK) AND attribute_not_exists(aggregatedAt)",
        ExpressionAttributeValues: { ":now": options.nowIso },
      },
    },
  ];

  if (hasVisitorPut && inc.visitorKey) {
    transactItems.push({
      Put: {
        TableName: tableName,
        Item: {
          PK: pk,
          SK: visitorSk(inc.visitorKey),
          tenantId: inc.tenantId,
          code: inc.code,
          visitorKey: inc.visitorKey,
          firstSeenAt: inc.ts,
          ...(inc.visitorExpiresAt !== undefined
            ? { expiresAt: inc.visitorExpiresAt }
            : {}),
        },
        ConditionExpression: "attribute_not_exists(PK)",
      },
    });
  }

  transactItems.push(buildTotalUpdate(tableName, pk, inc, uniqueVisitors));
  transactItems.push(buildHourUpdate(tableName, pk, inc, uniqueVisitors));
  transactItems.push(...buildDimensionUpdates(tableName, pk, inc));

  try {
    await docClient.send(
      new TransactWriteCommand({ TransactItems: transactItems }),
    );
    return "applied";
  } catch (err) {
    if (err instanceof TransactionCanceledException) {
      const reasons = err.CancellationReasons ?? [];
      if (reasons[0]?.Code === "ConditionalCheckFailed") {
        return "already_aggregated";
      }
      if (hasVisitorPut && reasons[1]?.Code === "ConditionalCheckFailed") {
        return "visitor_exists";
      }
    }
    throw err;
  }
}

function toNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function toLinkTotal(item: Record<string, unknown>): LinkTotalRecord {
  return {
    code: item.code as string,
    clicks: toNumber(item.clicks),
    previews: toNumber(item.previews),
    visits: toNumber(item.visits),
    uniqueVisitors: toNumber(item.uniqueVisitors),
    conversions: toNumber(item.conversions),
    conversionValue: toNumber(item.conversionValue),
    ...(typeof item.firstEventAt === "string"
      ? { firstEventAt: item.firstEventAt }
      : {}),
  };
}

function toHourlyBucket(item: Record<string, unknown>): HourlyBucket {
  return {
    hour: item.hour as string,
    clicks: toNumber(item.clicks),
    previews: toNumber(item.previews),
    visits: toNumber(item.visits),
    uniqueVisitors: toNumber(item.uniqueVisitors),
    conversions: toNumber(item.conversions),
    conversionValue: toNumber(item.conversionValue),
  };
}

function toDimensionRecord(item: Record<string, unknown>): DimensionRecord {
  return {
    dimension: item.dimension as StatsDimensionName,
    value: item.value as string,
    count: toNumber(item.count),
  };
}

export async function batchGetTotals(
  tenantId: string,
  codes: string[],
): Promise<Map<string, LinkTotalRecord>> {
  const uniqueCodes = Array.from(new Set(codes));
  const map = new Map<string, LinkTotalRecord>();
  if (uniqueCodes.length === 0) {
    return map;
  }

  const tableName = getTableName();
  for (let i = 0; i < uniqueCodes.length; i += 100) {
    const chunk = uniqueCodes.slice(i, i + 100);
    let keys: Record<string, unknown>[] = chunk.map((code) => ({
      PK: linkEventsPk(tenantId, code),
      SK: statsTotalSk(),
    }));

    while (keys.length > 0) {
      const res = await docClient.send(
        new BatchGetCommand({
          RequestItems: { [tableName]: { Keys: keys } },
        }),
      );
      for (const item of res.Responses?.[tableName] ?? []) {
        const record = toLinkTotal(item as Record<string, unknown>);
        map.set(record.code, record);
      }
      keys =
        (res.UnprocessedKeys?.[tableName]?.Keys as
          | Record<string, unknown>[]
          | undefined) ?? [];
    }
  }

  return map;
}

export async function queryHourly(
  tenantId: string,
  code: string,
  fromHour: string,
  toHour: string,
): Promise<HourlyBucket[]> {
  const items: Record<string, unknown>[] = [];
  let startKey: Record<string, unknown> | undefined;
  do {
    const res = await docClient.send(
      new QueryCommand({
        TableName: getTableName(),
        KeyConditionExpression: "PK = :pk AND SK BETWEEN :from AND :to",
        ExpressionAttributeValues: {
          ":pk": linkEventsPk(tenantId, code),
          ":from": statsHourSk(fromHour),
          ":to": statsHourSk(toHour),
        },
        ...(startKey ? { ExclusiveStartKey: startKey } : {}),
      }),
    );
    items.push(...((res.Items ?? []) as Record<string, unknown>[]));
    startKey = res.LastEvaluatedKey as Record<string, unknown> | undefined;
  } while (startKey);
  return items.map(toHourlyBucket);
}

export async function queryDimensions(
  tenantId: string,
  code: string,
): Promise<DimensionRecord[]> {
  const items: Record<string, unknown>[] = [];
  let startKey: Record<string, unknown> | undefined;
  do {
    const res = await docClient.send(
      new QueryCommand({
        TableName: getTableName(),
        KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
        ExpressionAttributeValues: {
          ":pk": linkEventsPk(tenantId, code),
          ":prefix": STATS_DIM_PREFIX,
        },
        ...(startKey ? { ExclusiveStartKey: startKey } : {}),
      }),
    );
    items.push(...((res.Items ?? []) as Record<string, unknown>[]));
    startKey = res.LastEvaluatedKey as Record<string, unknown> | undefined;
  } while (startKey);
  return items.map(toDimensionRecord);
}

export type ApplyPageEntryResult = "applied" | "already_aggregated";

export async function applyPageEntry(
  inc: PageDayIncrement,
  nowIso: string,
): Promise<ApplyPageEntryResult> {
  const tableName = getTableName();
  const sourceAttr = SOURCE_COUNTER[inc.source];
  const addExpr = sourceAttr
    ? `ADD entries :one, ${sourceAttr} :one`
    : "ADD entries :one";

  try {
    await docClient.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName: tableName,
              Key: { PK: inc.eventPk, SK: inc.eventSk },
              UpdateExpression: "SET aggregatedAt = :now",
              ConditionExpression:
                "attribute_exists(PK) AND attribute_not_exists(aggregatedAt)",
              ExpressionAttributeValues: { ":now": nowIso },
            },
          },
          {
            Update: {
              TableName: tableName,
              Key: {
                PK: pagesStatsPk(inc.tenantId),
                SK: pageDaySk(inc.day, inc.siteKey, inc.path),
              },
              UpdateExpression:
                "SET tenantId = if_not_exists(tenantId, :tenantId), " +
                "#day = if_not_exists(#day, :day), " +
                "siteKey = if_not_exists(siteKey, :siteKey), " +
                "#path = if_not_exists(#path, :path) " +
                addExpr,
              ExpressionAttributeNames: { "#day": "day", "#path": "path" },
              ExpressionAttributeValues: {
                ":tenantId": inc.tenantId,
                ":day": inc.day,
                ":siteKey": inc.siteKey,
                ":path": inc.path,
                ":one": 1,
              },
            },
          },
        ],
      }),
    );
    return "applied";
  } catch (err) {
    if (
      err instanceof TransactionCanceledException &&
      err.CancellationReasons?.[0]?.Code === "ConditionalCheckFailed"
    ) {
      return "already_aggregated";
    }
    throw err;
  }
}

export type ApplyGoalEventResult =
  | "applied"
  | "already_aggregated"
  | "journey_conflict";

const GOAL_EVENT_CONFLICT_ATTEMPTS = 4;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransactionConflict(err: TransactionCanceledException): boolean {
  return (err.CancellationReasons ?? []).some(
    (reason) => reason.Code === "TransactionConflict",
  );
}

function goalCounterUpdate(input: {
  tableName: string;
  pk: string;
  sk: string;
  inc: GoalDayIncrement;
  item?: GoalDayIncrement["item"];
}) {
  const { tableName, pk, sk, inc, item } = input;
  const names: Record<string, string> = {
    "#day": "day",
    "#type": "type",
    "#name": "name",
    "#count": "count",
    "#value": "value",
  };
  const values: Record<string, unknown> = {
    ":tenantId": inc.tenantId,
    ":day": inc.day,
    ":siteKey": inc.siteKey,
    ":type": inc.type,
    ":name": inc.name,
    ":one": inc.count,
    ":value": inc.value,
  };
  const setParts = [
    "tenantId = if_not_exists(tenantId, :tenantId)",
    "#day = if_not_exists(#day, :day)",
    "siteKey = if_not_exists(siteKey, :siteKey)",
    "#type = if_not_exists(#type, :type)",
    "#name = if_not_exists(#name, :name)",
  ];

  if (item?.id) {
    setParts.push("itemId = if_not_exists(itemId, :itemId)");
    values[":itemId"] = item.id;
  }
  if (item?.type) {
    setParts.push("itemType = if_not_exists(itemType, :itemType)");
    values[":itemType"] = item.type;
  }
  if (item?.name) {
    setParts.push("itemName = :itemName");
    values[":itemName"] = item.name;
  }

  return {
    Update: {
      TableName: tableName,
      Key: { PK: pk, SK: sk },
      UpdateExpression:
        `SET ${setParts.join(", ")} ADD #count :one, #value :value`,
      ExpressionAttributeNames: names,
      ExpressionAttributeValues: values,
    },
  };
}

function toOriginItem(item: Record<string, unknown>): GoalDayItem | undefined {
  if (typeof item.originHash !== "string" || item.originHash.length === 0) {
    return undefined;
  }
  return {
    hash: item.originHash,
    ...(typeof item.originId === "string" ? { id: item.originId } : {}),
    ...(typeof item.originType === "string" ? { type: item.originType } : {}),
    ...(typeof item.originName === "string" ? { name: item.originName } : {}),
  };
}

function toFunnelJourney(item: Record<string, unknown>): FunnelJourney | null {
  if (
    typeof item.goalId !== "string" ||
    typeof item.funnelId !== "string" ||
    typeof item.version !== "number" ||
    typeof item.startedAt !== "string" ||
    typeof item.startedDay !== "string" ||
    typeof item.reachedStep !== "number" ||
    typeof item.revision !== "number"
  ) {
    return null;
  }
  const originItem = toOriginItem(item);
  return {
    goalId: item.goalId,
    funnelId: item.funnelId,
    version: item.version,
    startedAt: item.startedAt,
    startedDay: item.startedDay,
    reachedStep: item.reachedStep,
    revision: item.revision,
    ...(originItem ? { originItem } : {}),
  };
}

export async function getFunnelJourney(
  visitorPk: string,
  goalId: string,
  funnelId: string,
  version: number,
): Promise<FunnelJourney | null> {
  const result = await docClient.send(
    new GetCommand({
      TableName: getTableName(),
      Key: { PK: visitorPk, SK: journeySk(goalId, funnelId, version) },
      ConsistentRead: true,
    }),
  );
  return result.Item ? toFunnelJourney(result.Item as Record<string, unknown>) : null;
}

function journeyPut(
  tableName: string,
  visitorPk: string,
  tenantId: string,
  write: FunnelProgressWrite,
) {
  const origin = write.journey.originItem;
  return {
    Put: {
      TableName: tableName,
      Item: {
        PK: visitorPk,
        SK: journeySk(write.goalId, write.funnelId, write.version),
        tenantId,
        visitorId: write.visitorId,
        goalId: write.goalId,
        funnelId: write.funnelId,
        version: write.version,
        startedAt: write.journey.startedAt,
        startedDay: write.journey.startedDay,
        reachedStep: write.journey.reachedStep,
        revision: write.journey.revision,
        expiresAt: write.expiresAt,
        ...(origin
          ? {
              originHash: origin.hash,
              ...(origin.id ? { originId: origin.id } : {}),
              ...(origin.type ? { originType: origin.type } : {}),
              ...(origin.name ? { originName: origin.name } : {}),
            }
          : {}),
      },
      ConditionExpression:
        write.expectedRevision === null
          ? "attribute_not_exists(PK)"
          : "revision = :expectedRevision",
      ...(write.expectedRevision === null
        ? {}
        : {
            ExpressionAttributeValues: {
              ":expectedRevision": write.expectedRevision,
            },
          }),
    },
  };
}

function funnelDayUpdate(
  tableName: string,
  tenantId: string,
  write: FunnelProgressWrite,
) {
  const names: Record<string, string> = { "#day": "day" };
  const values: Record<string, unknown> = {
    ":tenantId": tenantId,
    ":goalId": write.goalId,
    ":funnelId": write.funnelId,
    ":version": write.version,
    ":day": write.day,
    ":one": 1,
  };
  const addParts = write.stepIndexes.map((index) => {
    const attr = `s${index}`;
    names[`#${attr}`] = attr;
    return `#${attr} :one`;
  });
  return {
    Update: {
      TableName: tableName,
      Key: {
        PK: goalFunnelStatsPk(tenantId, write.goalId),
        SK: funnelDaySk(write.funnelId, write.version, write.day),
      },
      UpdateExpression:
        "SET tenantId = if_not_exists(tenantId, :tenantId), " +
        "goalId = if_not_exists(goalId, :goalId), " +
        "funnelId = if_not_exists(funnelId, :funnelId), " +
        "version = if_not_exists(version, :version), " +
        "#day = if_not_exists(#day, :day) " +
        `ADD ${addParts.join(", ")}`,
      ExpressionAttributeNames: names,
      ExpressionAttributeValues: values,
    },
  };
}

function funnelItemUpdate(
  tableName: string,
  tenantId: string,
  write: FunnelProgressWrite,
) {
  const item = write.completedItem!;
  const names: Record<string, string> = {
    "#day": "day",
    "#count": "count",
  };
  const values: Record<string, unknown> = {
    ":tenantId": tenantId,
    ":goalId": write.goalId,
    ":funnelId": write.funnelId,
    ":version": write.version,
    ":day": write.day,
    ":itemHash": item.hash,
    ":one": 1,
  };
  const setParts = [
    "tenantId = if_not_exists(tenantId, :tenantId)",
    "goalId = if_not_exists(goalId, :goalId)",
    "funnelId = if_not_exists(funnelId, :funnelId)",
    "version = if_not_exists(version, :version)",
    "#day = if_not_exists(#day, :day)",
    "itemHash = if_not_exists(itemHash, :itemHash)",
  ];
  if (item.id) {
    setParts.push("itemId = if_not_exists(itemId, :itemId)");
    values[":itemId"] = item.id;
  }
  if (item.type) {
    setParts.push("itemType = if_not_exists(itemType, :itemType)");
    values[":itemType"] = item.type;
  }
  if (item.name) {
    setParts.push("itemName = :itemName");
    values[":itemName"] = item.name;
  }
  return {
    Update: {
      TableName: tableName,
      Key: {
        PK: goalFunnelStatsPk(tenantId, write.goalId),
        SK: funnelItemDaySk(
          write.funnelId,
          write.version,
          write.day,
          item.hash,
        ),
      },
      UpdateExpression: `SET ${setParts.join(", ")} ADD #count :one`,
      ExpressionAttributeNames: names,
      ExpressionAttributeValues: values,
    },
  };
}

async function writeGoalEvent(
  inc: GoalDayIncrement,
  nowIso: string,
  progress: FunnelProgressWrite[],
): Promise<ApplyGoalEventResult> {
  const tableName = getTableName();
  const pk = siteStatsPk(inc.tenantId, inc.siteKey);
  const transactItems: NonNullable<
    ConstructorParameters<typeof TransactWriteCommand>[0]["TransactItems"]
  > = [
    {
      Update: {
        TableName: tableName,
        Key: { PK: inc.eventPk, SK: inc.eventSk },
        UpdateExpression: "SET aggregatedAt = :now",
        ConditionExpression:
          "attribute_exists(PK) AND attribute_not_exists(aggregatedAt)",
        ExpressionAttributeValues: { ":now": nowIso },
      },
    },
    goalCounterUpdate({
      tableName,
      pk,
      sk: goalEventDaySk(inc.day, inc.type, inc.name),
      inc,
    }),
  ];

  if (inc.item) {
    transactItems.push(
      goalCounterUpdate({
        tableName,
        pk,
        sk: goalItemDaySk(inc.day, inc.type, inc.name, inc.item.hash),
        inc,
        item: inc.item,
      }),
    );
  }

  const journeyIndexes: number[] = [];
  for (const write of progress) {
    journeyIndexes.push(transactItems.length);
    transactItems.push(journeyPut(tableName, inc.eventPk, inc.tenantId, write));
    if (write.stepIndexes.length > 0) {
      transactItems.push(funnelDayUpdate(tableName, inc.tenantId, write));
    }
    if (write.completedItem) {
      transactItems.push(funnelItemUpdate(tableName, inc.tenantId, write));
    }
  }

  try {
    await docClient.send(
      new TransactWriteCommand({ TransactItems: transactItems }),
    );
    return "applied";
  } catch (err) {
    if (err instanceof TransactionCanceledException) {
      const reasons = err.CancellationReasons ?? [];
      if (reasons[0]?.Code === "ConditionalCheckFailed") {
        return "already_aggregated";
      }
      if (
        journeyIndexes.some(
          (index) => reasons[index]?.Code === "ConditionalCheckFailed",
        )
      ) {
        return "journey_conflict";
      }
    }
    throw err;
  }
}

export async function applyGoalEvent(
  inc: GoalDayIncrement,
  nowIso: string,
  progress: FunnelProgressWrite[] = [],
): Promise<ApplyGoalEventResult> {
  for (let attempt = 0; attempt < GOAL_EVENT_CONFLICT_ATTEMPTS; attempt++) {
    try {
      return await writeGoalEvent(inc, nowIso, progress);
    } catch (err) {
      if (
        err instanceof TransactionCanceledException &&
        isTransactionConflict(err) &&
        attempt < GOAL_EVENT_CONFLICT_ATTEMPTS - 1
      ) {
        await sleep(20 * 2 ** attempt);
        continue;
      }
      throw err;
    }
  }
  throw new Error("No se pudo agregar el evento del objetivo");
}

export interface PageDayRecord {
  siteKey: string;
  path: string;
  entries: number;
  viaMessage: number;
  google: number;
  ai: number;
  referral: number;
}

export async function queryPageDays(
  tenantId: string,
  fromDay: string,
  toDay: string,
): Promise<PageDayRecord[]> {
  const records: PageDayRecord[] = [];
  let startKey: Record<string, unknown> | undefined;
  do {
    const res = await docClient.send(
      new QueryCommand({
        TableName: getTableName(),
        KeyConditionExpression: "PK = :pk AND SK BETWEEN :from AND :to",
        ExpressionAttributeValues: {
          ":pk": pagesStatsPk(tenantId),
          ":from": `${STATS_PAGE_DAY_PREFIX}${fromDay}#`,
          ":to": `${STATS_PAGE_DAY_PREFIX}${toDay}#\uffff`,
        },
        ...(startKey ? { ExclusiveStartKey: startKey } : {}),
      }),
    );
    for (const item of res.Items ?? []) {
      const siteKey =
        typeof item.siteKey === "string" && item.siteKey.length > 0
          ? item.siteKey
          : UNKNOWN_SITE_KEY;
      records.push({
        siteKey,
        path: item.path as string,
        entries: toNumber(item.entries),
        viaMessage: toNumber(item.viaMessage),
        google: toNumber(item.google),
        ai: toNumber(item.ai),
        referral: toNumber(item.referral),
      });
    }
    startKey = res.LastEvaluatedKey as Record<string, unknown> | undefined;
  } while (startKey);
  return records;
}

export interface GoalEventDayRecord {
  day: string;
  type: "event" | "conversion";
  name: string;
  count: number;
  value: number;
}

export interface GoalItemDayRecord extends GoalEventDayRecord {
  hash: string;
  itemId?: string;
  itemType?: string;
  itemName?: string;
}

function goalEventType(value: unknown): "event" | "conversion" | null {
  return value === "event" || value === "conversion" ? value : null;
}

function itemHashFromSk(sk: string): string {
  const hash = sk.slice(sk.lastIndexOf("#") + 1);
  return hash;
}

async function querySiteDayItems(
  tenantId: string,
  siteKey: string,
  prefix: string,
  fromDay: string,
  toDay: string,
): Promise<Record<string, unknown>[]> {
  const items: Record<string, unknown>[] = [];
  let startKey: Record<string, unknown> | undefined;
  do {
    const res = await docClient.send(
      new QueryCommand({
        TableName: getTableName(),
        KeyConditionExpression: "PK = :pk AND SK BETWEEN :from AND :to",
        ExpressionAttributeValues: {
          ":pk": siteStatsPk(tenantId, siteKey),
          ":from": `${prefix}${fromDay}#`,
          ":to": `${prefix}${toDay}#\uffff`,
        },
        ...(startKey ? { ExclusiveStartKey: startKey } : {}),
      }),
    );
    items.push(...((res.Items ?? []) as Record<string, unknown>[]));
    startKey = res.LastEvaluatedKey as Record<string, unknown> | undefined;
  } while (startKey);
  return items;
}

export async function queryGoalEventDays(
  tenantId: string,
  siteKey: string,
  fromDay: string,
  toDay: string,
): Promise<GoalEventDayRecord[]> {
  const items = await querySiteDayItems(
    tenantId,
    siteKey,
    STATS_EVENT_DAY_PREFIX,
    fromDay,
    toDay,
  );
  const records: GoalEventDayRecord[] = [];
  for (const item of items) {
    const type = goalEventType(item.type);
    if (!type || typeof item.day !== "string") {
      continue;
    }
    records.push({
      day: item.day,
      type,
      name: typeof item.name === "string" ? item.name : "",
      count: toNumber(item.count),
      value: toNumber(item.value),
    });
  }
  return records;
}

const MAX_FUNNEL_STEPS = 8;

export interface FunnelDayRecord {
  day: string;
  steps: number[];
}

export interface FunnelItemDayRecord {
  day: string;
  hash: string;
  count: number;
  itemId?: string;
  itemType?: string;
  itemName?: string;
}

function funnelStepCounts(item: Record<string, unknown>): number[] {
  return Array.from({ length: MAX_FUNNEL_STEPS }, (_, index) =>
    toNumber(item[`s${index}`]),
  );
}

async function queryGoalFunnelItems(
  tenantId: string,
  goalId: string,
  fromSk: string,
  toSk: string,
): Promise<Record<string, unknown>[]> {
  const items: Record<string, unknown>[] = [];
  let startKey: Record<string, unknown> | undefined;
  do {
    const res = await docClient.send(
      new QueryCommand({
        TableName: getTableName(),
        KeyConditionExpression: "PK = :pk AND SK BETWEEN :from AND :to",
        ExpressionAttributeValues: {
          ":pk": goalFunnelStatsPk(tenantId, goalId),
          ":from": fromSk,
          ":to": toSk,
        },
        ...(startKey ? { ExclusiveStartKey: startKey } : {}),
      }),
    );
    items.push(...((res.Items ?? []) as Record<string, unknown>[]));
    startKey = res.LastEvaluatedKey as Record<string, unknown> | undefined;
  } while (startKey);
  return items;
}

export async function queryFunnelDays(
  tenantId: string,
  goalId: string,
  funnelId: string,
  version: number,
  fromDay: string,
  toDay: string,
): Promise<FunnelDayRecord[]> {
  const prefix = funnelDayPrefix(funnelId, version);
  const items = await queryGoalFunnelItems(
    tenantId,
    goalId,
    `${prefix}${fromDay}`,
    `${prefix}${toDay}\uffff`,
  );
  const records: FunnelDayRecord[] = [];
  for (const item of items) {
    if (typeof item.day !== "string") continue;
    records.push({
      day: item.day,
      steps: funnelStepCounts(item),
    });
  }
  return records;
}

export async function queryFunnelItemDays(
  tenantId: string,
  goalId: string,
  funnelId: string,
  version: number,
  fromDay: string,
  toDay: string,
): Promise<FunnelItemDayRecord[]> {
  const prefix = funnelItemDayPrefix(funnelId, version);
  const items = await queryGoalFunnelItems(
    tenantId,
    goalId,
    `${prefix}${fromDay}#`,
    `${prefix}${toDay}#\uffff`,
  );
  const records: FunnelItemDayRecord[] = [];
  for (const item of items) {
    if (typeof item.day !== "string" || typeof item.SK !== "string") continue;
    const hash =
      typeof item.itemHash === "string" && item.itemHash.length > 0
        ? item.itemHash
        : itemHashFromSk(item.SK);
    if (!hash) continue;
    records.push({
      day: item.day,
      hash,
      count: toNumber(item.count),
      ...(typeof item.itemId === "string" ? { itemId: item.itemId } : {}),
      ...(typeof item.itemType === "string" ? { itemType: item.itemType } : {}),
      ...(typeof item.itemName === "string" ? { itemName: item.itemName } : {}),
    });
  }
  return records;
}

export async function queryGoalItemDays(
  tenantId: string,
  siteKey: string,
  fromDay: string,
  toDay: string,
): Promise<GoalItemDayRecord[]> {
  const items = await querySiteDayItems(
    tenantId,
    siteKey,
    STATS_ITEM_DAY_PREFIX,
    fromDay,
    toDay,
  );
  const records: GoalItemDayRecord[] = [];
  for (const item of items) {
    const type = goalEventType(item.type);
    if (
      !type ||
      typeof item.day !== "string" ||
      typeof item.SK !== "string"
    ) {
      continue;
    }
    const hash = itemHashFromSk(item.SK);
    if (!hash) {
      continue;
    }
    records.push({
      day: item.day,
      type,
      name: typeof item.name === "string" ? item.name : "",
      count: toNumber(item.count),
      value: toNumber(item.value),
      hash,
      ...(typeof item.itemId === "string" ? { itemId: item.itemId } : {}),
      ...(typeof item.itemType === "string" ? { itemType: item.itemType } : {}),
      ...(typeof item.itemName === "string" ? { itemName: item.itemName } : {}),
    });
  }
  return records;
}
