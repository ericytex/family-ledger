import { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface SummaryCardProps {
  title: string;
  value: string;
  subtitle: string;
  icon: LucideIcon;
  variant: "income" | "expense" | "balance";
}

export function SummaryCard({ title, value, subtitle, icon: Icon, variant }: SummaryCardProps) {
  const borderColors = {
    income: "border-l-success",
    expense: "border-l-danger",
    balance: "border-l-primary",
  };

  const iconBgColors = {
    income: "bg-success/10 text-success",
    expense: "bg-danger/10 text-danger",
    balance: "bg-primary/10 text-primary",
  };

  return (
    <Card className={cn(
      "p-4 sm:p-6 border-l-4 transition-all duration-300 hover:shadow-lg hover:-translate-y-1",
      borderColors[variant]
    )}>
      <div className="flex items-center justify-between mb-3 sm:mb-4">
        <h3 className="text-xs sm:text-sm font-medium uppercase tracking-wider text-muted-foreground">
          {title}
        </h3>
        <div className={cn("p-1.5 sm:p-2 rounded-full", iconBgColors[variant])}>
          <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </div>
      </div>
      <p className="text-xl sm:text-2xl font-bold text-foreground mb-1 break-words">{value}</p>
      <p className="text-xs text-muted-foreground">{subtitle}</p>
    </Card>
  );
}
