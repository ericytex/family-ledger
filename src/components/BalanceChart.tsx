import { Card } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, Cell } from "recharts";

interface BalanceChartProps {
  income: number;
  expenses: number;
}

export function BalanceChart({ income, expenses }: BalanceChartProps) {
  const data = [
    { name: "Income", value: income, color: "hsl(var(--success))" },
    { name: "Expenses", value: expenses, color: "hsl(var(--danger))" },
  ];

  const formatCurrency = (value: number) => {
    return `UGX ${value.toLocaleString("en-US")}`;
  };

  return (
    <Card className="p-3 sm:p-4">
      <h2 className="text-base sm:text-lg font-semibold text-foreground mb-2 sm:mb-3">Income vs Expenses</h2>
      <div className="h-40 sm:h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <XAxis
              dataKey="name"
              axisLine={false}
              tickLine={false}
              style={{ fontSize: "11px" }}
              tick={{ fontSize: 11 }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              style={{ fontSize: "11px" }}
              tick={{ fontSize: 11 }}
              tickFormatter={(value) => `${(value / 1000000).toFixed(1)}M`}
            />
            <Tooltip
              formatter={(value: number) => formatCurrency(value)}
              contentStyle={{
                backgroundColor: "hsl(var(--card))",
                border: "1px solid hsl(var(--border))",
                borderRadius: "8px",
                fontSize: "12px",
              }}
            />
            <Bar dataKey="value" radius={[8, 8, 0, 0]} barSize={50}>
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
