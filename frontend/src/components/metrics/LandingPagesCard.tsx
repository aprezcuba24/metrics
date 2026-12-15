import { useState } from "react";
import { BreakdownList } from "@/components/ui/BreakdownList";
import type { BreakdownItem, ChannelPagesBreakdown } from "@/types/stats";

const ALL_CHANNELS = "all";

function toListItems(items: BreakdownItem[]) {
  return items.map((item) => ({
    label: item.value === "unknown" ? "Desconocido" : item.value,
    count: item.count,
  }));
}

export interface LandingPagesCardProps {
  pages: BreakdownItem[];
  pagesByChannel: ChannelPagesBreakdown[];
}

export function LandingPagesCard({ pages, pagesByChannel }: LandingPagesCardProps) {
  const [channelId, setChannelId] = useState(ALL_CHANNELS);

  if (pages.length === 0) {
    return null;
  }

  const selected =
    channelId === ALL_CHANNELS
      ? undefined
      : pagesByChannel.find((c) => c.channelId === channelId);
  const items = selected ? selected.items : pages;

  return (
    <BreakdownList
      title="Páginas de entrada"
      description="URL interna por la que llegaron los visitantes desde este mensaje"
      items={toListItems(items)}
      monospaceLabels
      action={
        pagesByChannel.length > 0 ? (
          <select
            aria-label="Canal"
            value={selected ? channelId : ALL_CHANNELS}
            onChange={(e) => setChannelId(e.target.value)}
            className="h-8 rounded-md border bg-background px-2 text-sm"
          >
            <option value={ALL_CHANNELS}>Todos los canales</option>
            {pagesByChannel.map((c) => (
              <option key={c.channelId} value={c.channelId}>
                {c.channelName}
              </option>
            ))}
          </select>
        ) : undefined
      }
    />
  );
}
