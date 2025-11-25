import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, CheckCircle2, XCircle, Pencil, Trash2 } from "lucide-react";
import { BudgetStatus as BudgetStatusType, deleteBudget, Budget } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

interface BudgetStatusProps {
  budgetStatus: BudgetStatusType;
  onBudgetDeleted: () => void;
  onEdit: (budget: BudgetStatusType["budget"]) => void;
  isShared?: boolean;
}

export function BudgetStatusCard({ budgetStatus, onBudgetDeleted, onEdit, isShared = false }: BudgetStatusProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isDeleting, setIsDeleting] = useState(false);

  const formatCurrency = (amount: number) => {
    return `UGX ${amount.toLocaleString("en-US")}`;
  };

  const getStatusColor = () => {
    switch (budgetStatus.status) {
      case "over":
        return "text-danger";
      case "warning":
        return "text-warning";
      default:
        return "text-success";
    }
  };

  const getStatusIcon = () => {
    switch (budgetStatus.status) {
      case "over":
        return <XCircle className="h-4 w-4" />;
      case "warning":
        return <AlertTriangle className="h-4 w-4" />;
      default:
        return <CheckCircle2 className="h-4 w-4" />;
    }
  };

  const getStatusText = () => {
    switch (budgetStatus.status) {
      case "over":
        return "Over Budget";
      case "warning":
        return "Warning";
      default:
        return "On Track";
    }
  };

  const handleDelete = async () => {
    if (!confirm(`Delete budget for ${budgetStatus.budget.category}?`)) return;
    setIsDeleting(true);

    const budgetId = budgetStatus.budget.id;

    // Optimistic update - remove from UI immediately
    queryClient.setQueryData<BudgetStatusType[]>(["budgetStatuses"], (old) => {
      if (!old) return old;
      return old.filter((bs) => bs.budget.id !== budgetId);
    });

    queryClient.setQueryData<Budget[]>(["budgets"], (old) => {
      if (!old) return old;
      return old.filter((b) => b.id !== budgetId);
    });

    // Invalidate related queries immediately
    queryClient.invalidateQueries({ queryKey: ["summary"] });
    queryClient.invalidateQueries({ queryKey: ["categoryBreakdown"] });

    try {
      await deleteBudget(budgetId);
      toast({
        title: "Budget deleted",
        description: "Budget has been removed.",
      });
      // Refetch to ensure consistency
      queryClient.invalidateQueries({ queryKey: ["budgetStatuses"] });
      queryClient.invalidateQueries({ queryKey: ["budgets"] });
      onBudgetDeleted();
    } catch (error) {
      // Rollback on error
      queryClient.invalidateQueries({ queryKey: ["budgetStatuses"] });
      queryClient.invalidateQueries({ queryKey: ["budgets"] });
      queryClient.invalidateQueries({ queryKey: ["summary"] });
      queryClient.invalidateQueries({ queryKey: ["categoryBreakdown"] });
      toast({
        title: "Error",
        description: "Failed to delete budget.",
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <h3 className="text-base sm:text-lg font-semibold text-foreground">
              {budgetStatus.budget.category}
            </h3>
            <Badge
              variant={budgetStatus.status === "over" ? "destructive" : budgetStatus.status === "warning" ? "default" : "secondary"}
              className={cn(
                "text-xs",
                budgetStatus.status === "warning" && "bg-warning/10 text-warning hover:bg-warning/20"
              )}
            >
              {getStatusIcon()}
              <span className="ml-1">{getStatusText()}</span>
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mb-1">
            {new Date(budgetStatus.budget.period_start).toLocaleDateString()} -{" "}
            {new Date(budgetStatus.budget.period_end).toLocaleDateString()}
          </p>
        </div>
        {!isShared && (
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onEdit(budgetStatus.budget)}
              className="h-8 w-8 text-primary/60 hover:text-primary"
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleDelete}
              disabled={isDeleting}
              className="h-8 w-8 text-danger/60 hover:text-danger"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Budget:</span>
          <span className="font-semibold">{formatCurrency(budgetStatus.budget.amount)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Spent:</span>
          <span className={cn("font-semibold", getStatusColor())}>
            {formatCurrency(budgetStatus.spent)}
          </span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Remaining:</span>
          <span className={cn("font-semibold", budgetStatus.remaining < 0 ? "text-danger" : "text-success")}>
            {formatCurrency(budgetStatus.remaining)}
          </span>
        </div>

        <div className="pt-2">
          <div className="flex justify-between text-xs mb-1">
            <span className="text-muted-foreground">Progress</span>
            <span className={cn("font-medium", getStatusColor())}>
              {budgetStatus.percentage.toFixed(1)}%
            </span>
          </div>
          <div className="relative">
            <Progress
              value={Math.min(budgetStatus.percentage, 100)}
              className={cn(
                "h-2",
                budgetStatus.status === "over" && "[&>div]:bg-danger",
                budgetStatus.status === "warning" && "[&>div]:bg-warning",
                budgetStatus.status === "under" && "[&>div]:bg-success"
              )}
            />
          </div>
        </div>
      </div>
    </Card>
  );
}

