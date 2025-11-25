import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  PieChart, 
  Pie, 
  Cell, 
  ResponsiveContainer, 
  Legend, 
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Treemap
} from "recharts";
import { PieChartIcon, BarChart3, BarChart4, Grid3x3 } from "lucide-react";

interface ExpenseChartProps {
  data: { category: string; amount: number }[];
}

const COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
  "hsl(var(--chart-6))",
  "hsl(var(--chart-7))",
  "hsl(var(--chart-8))",
  "hsl(var(--chart-9))",
  "hsl(var(--chart-10))",
  "hsl(var(--chart-11))",
  "hsl(var(--chart-12))",
];

type ChartType = "pie" | "bar" | "horizontal" | "treemap";

export function ExpenseChart({ data }: ExpenseChartProps) {
  const [chartType, setChartType] = useState<ChartType>("pie");

  const chartData = data.map((item) => ({
    name: item.category,
    value: item.amount,
  }));

  const formatCurrency = (value: number) => {
    return `UGX ${value.toLocaleString("en-US")}`;
  };

  const chartTypes = [
    { type: "pie" as ChartType, icon: PieChartIcon, label: "Pie" },
    { type: "bar" as ChartType, icon: BarChart3, label: "Bar" },
    { type: "horizontal" as ChartType, icon: BarChart4, label: "H-Bar" },
    { type: "treemap" as ChartType, icon: Grid3x3, label: "Tree" },
  ];

  const renderChart = () => {
    if (chartData.length === 0) {
      return (
        <div className="flex items-center justify-center h-full text-muted-foreground">
          No expense data
        </div>
      );
    }

    switch (chartType) {
      case "pie":
        return (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={80}
                paddingAngle={2}
                dataKey="value"
              >
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                formatter={(value: number) => formatCurrency(value)}
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "8px",
                }}
              />
              <Legend
                layout="vertical"
                align="right"
                verticalAlign="middle"
                wrapperStyle={{ fontSize: "11px" }}
                className="hidden sm:block"
              />
            </PieChart>
          </ResponsiveContainer>
        );

      case "bar":
        return (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis 
                dataKey="name" 
                angle={-45}
                textAnchor="end"
                height={80}
                tick={{ fontSize: 9, fill: "hsl(var(--foreground))" }}
              />
              <YAxis tick={{ fontSize: 9, fill: "hsl(var(--foreground))" }} />
              <Tooltip
                formatter={(value: number) => formatCurrency(value)}
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "8px",
                }}
              />
              <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        );

      case "horizontal":
        return (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis type="number" tick={{ fill: "hsl(var(--foreground))" }} />
              <YAxis 
                dataKey="name" 
                type="category"
                width={100}
                tick={{ fontSize: 9, fill: "hsl(var(--foreground))" }}
              />
              <Tooltip
                formatter={(value: number) => formatCurrency(value)}
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "8px",
                }}
              />
              <Bar dataKey="value" radius={[0, 8, 8, 0]}>
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        );

      case "treemap":
        return (
          <ResponsiveContainer width="100%" height="100%">
            <Treemap
              data={chartData}
              dataKey="value"
              aspectRatio={4 / 3}
              stroke="hsl(var(--background))"
              fill="hsl(var(--chart-1))"
            >
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Treemap>
          </ResponsiveContainer>
        );
    }
  };

  return (
    <Card className="p-3 sm:p-4">
      <div className="flex items-center justify-between mb-2 sm:mb-3">
        <h2 className="text-base sm:text-lg font-semibold text-foreground">Expense Breakdown</h2>
        <div className="flex gap-1">
          {chartTypes.map(({ type, icon: Icon, label }) => (
            <Button
              key={type}
              variant={chartType === type ? "default" : "ghost"}
              size="sm"
              onClick={() => setChartType(type)}
              className="h-8 w-8 sm:h-9 sm:w-9 p-0"
              title={label}
            >
              <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </Button>
          ))}
        </div>
      </div>
      <div className="h-48 sm:h-56 w-full">
        {renderChart()}
      </div>
    </Card>
  );
}
