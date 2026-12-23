import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

export interface BarComparisonItem {
  label: string;
  value: number;
}

export interface BarComparisonChartProps {
  title: string;
  description?: string;
  data: BarComparisonItem[];
  valueLabel: string;
  color?: string;
  emptyMessage?: string;
  footer?: ReactNode;
}

export function BarComparisonChart({
  title,
  description,
  data,
  valueLabel,
  color = "var(--chart-1)",
  emptyMessage = "Sin datos todavía",
  footer,
}: BarComparisonChartProps) {
  const config: ChartConfig = {
    value: { label: valueLabel, color },
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            {emptyMessage}
          </p>
        ) : (
          <ChartContainer config={config} className="h-[240px] w-full">
            <BarChart data={data} margin={{ left: 4, right: 12, top: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
                width={36}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="value" fill="var(--color-value)" radius={4} />
            </BarChart>
          </ChartContainer>
        )}
        {footer}
      </CardContent>
    </Card>
  );
}
