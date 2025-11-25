import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Lightbulb, TrendingUp, TrendingDown, AlertCircle } from "lucide-react";
import { Transaction, getCategoryBreakdown } from "@/lib/supabase";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";

interface SpendingRecommendationsProps {
  transactions: Transaction[];
  categoryBreakdown: { category: string; amount: number }[];
  totalIncome: number;
  totalExpenses: number;
}

export function SpendingRecommendations({
  transactions,
  categoryBreakdown,
  totalIncome,
  totalExpenses,
}: SpendingRecommendationsProps) {
  const recommendations = useMemo(() => {
    const recs: Array<{ type: "info" | "warning" | "success"; title: string; description: string }> = [];

    // Calculate spending ratio
    const spendingRatio = totalIncome > 0 ? (totalExpenses / totalIncome) * 100 : 0;

    // Spending ratio recommendations
    if (spendingRatio > 90) {
      recs.push({
        type: "warning",
        title: "High Spending Ratio",
        description: `You're spending ${spendingRatio.toFixed(1)}% of your income. Consider reducing expenses to build savings.`,
      });
    } else if (spendingRatio > 75) {
      recs.push({
        type: "info",
        title: "Moderate Spending",
        description: `You're spending ${spendingRatio.toFixed(1)}% of your income. Aim to save at least 20% for financial security.`,
      });
    } else if (spendingRatio <= 50) {
      recs.push({
        type: "success",
        title: "Excellent Savings Rate",
        description: `Great job! You're saving ${(100 - spendingRatio).toFixed(1)}% of your income. Keep it up!`,
      });
    }

    // Category analysis
    if (categoryBreakdown.length > 0) {
      const totalExpenseAmount = categoryBreakdown.reduce((sum, item) => sum + item.amount, 0);
      const topCategory = categoryBreakdown.reduce((max, item) =>
        item.amount > max.amount ? item : max
      );

      if (topCategory.amount / totalExpenseAmount > 0.4) {
        recs.push({
          type: "info",
          title: "Category Concentration",
          description: `${topCategory.category} accounts for ${((topCategory.amount / totalExpenseAmount) * 100).toFixed(1)}% of expenses. Consider diversifying spending.`,
        });
      }

      // Find categories with high spending
      const highSpendingCategories = categoryBreakdown.filter(
        (item) => item.amount / totalExpenseAmount > 0.2
      );

      if (highSpendingCategories.length > 3) {
        recs.push({
          type: "warning",
          title: "Multiple High-Spending Categories",
          description: `You have ${highSpendingCategories.length} categories consuming over 20% of expenses. Review and optimize.`,
        });
      }
    }

    // Monthly trend analysis (if we have enough data)
    if (transactions.length >= 10) {
      const monthlyExpenses = transactions
        .filter((t) => t.type === "expense")
        .reduce((acc, t) => {
          const month = new Date(t.date).toISOString().slice(0, 7);
          if (!acc[month]) acc[month] = 0;
          acc[month] += t.amount;
          return acc;
        }, {} as Record<string, number>);

      const months = Object.keys(monthlyExpenses).sort();
      if (months.length >= 2) {
        const recent = monthlyExpenses[months[months.length - 1]];
        const previous = monthlyExpenses[months[months.length - 2]];
        const change = ((recent - previous) / previous) * 100;

        if (change > 20) {
          recs.push({
            type: "warning",
            title: "Rising Expenses",
            description: `Your expenses increased by ${change.toFixed(1)}% compared to last month. Review recent transactions.`,
          });
        } else if (change < -10) {
          recs.push({
            type: "success",
            title: "Reduced Spending",
            description: `Great! Your expenses decreased by ${Math.abs(change).toFixed(1)}% compared to last month.`,
          });
        }
      }
    }

    // Savings recommendation
    if (totalIncome > 0 && totalExpenses < totalIncome * 0.8) {
      const potentialSavings = totalIncome * 0.2;
      recs.push({
        type: "info",
        title: "Savings Opportunity",
        description: `Based on your income, consider setting aside ${(potentialSavings / 1000).toFixed(0)}K UGX monthly for savings.`,
      });
    }

    return recs;
  }, [transactions, categoryBreakdown, totalIncome, totalExpenses]);

  if (recommendations.length === 0) {
    return (
      <Card className="p-3 sm:p-4">
        <h2 className="text-base sm:text-lg font-semibold text-foreground mb-2 flex items-center gap-2">
          <Lightbulb className="h-4 w-4" />
          Spending Recommendations
        </h2>
        <p className="text-muted-foreground text-sm">Add more transactions to get personalized recommendations.</p>
      </Card>
    );
  }

  return (
    <Card className="p-4 sm:p-6">
      <h2 className="text-base sm:text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
        <Lightbulb className="h-4 w-4" />
        Spending Recommendations
      </h2>
      <div className="space-y-3">
        {recommendations.map((rec, index) => (
          <Alert
            key={index}
            variant={rec.type === "warning" ? "destructive" : rec.type === "success" ? "default" : "default"}
            className={
              rec.type === "success"
                ? "bg-success/10 border-success text-success [&>svg]:text-success"
                : rec.type === "info"
                ? "bg-primary/10 border-primary text-primary [&>svg]:text-primary"
                : ""
            }
          >
            {rec.type === "warning" ? (
              <AlertCircle className="h-4 w-4" />
            ) : rec.type === "success" ? (
              <TrendingDown className="h-4 w-4" />
            ) : (
              <TrendingUp className="h-4 w-4" />
            )}
            <AlertTitle>{rec.title}</AlertTitle>
            <AlertDescription>{rec.description}</AlertDescription>
          </Alert>
        ))}
      </div>
    </Card>
  );
}

