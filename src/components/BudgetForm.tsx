import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Calendar, Loader2, ChevronDown } from "lucide-react";
import { EXPENSE_CATEGORIES, addBudget, updateBudget, Budget, getProjects, Project } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { useQuery } from "@tanstack/react-query";

const budgetSchema = z.object({
  category: z.string().min(1, "Category is required"),
  amount: z.number().positive("Amount must be positive").max(999999999, "Amount too large"),
  period_type: z.enum(["monthly", "yearly"]),
  period_start: z.string().min(1, "Start date is required"),
  period_end: z.string().min(1, "End date is required"),
  alert_threshold: z.number().min(0).max(100),
});

interface BudgetFormProps {
  onBudgetAdded: () => void;
  editingBudget?: Budget | null;
  onCancel?: () => void;
  selectedProjectId?: string | null;
  onProjectChange?: (projectId: string | null) => void;
}

export function BudgetForm({ onBudgetAdded, editingBudget, onCancel, selectedProjectId, onProjectChange }: BudgetFormProps) {
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [periodType, setPeriodType] = useState<"monthly" | "yearly">("monthly");
  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");
  const [alertThreshold, setAlertThreshold] = useState("80");
  const [projectId, setProjectId] = useState<string | null>(selectedProjectId || null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isOpen, setIsOpen] = useState(false); // Default to closed
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: projects = [] } = useQuery({
    queryKey: ["projects"],
    queryFn: getProjects,
  });

  // Sync with parent selectedProjectId when it changes (only for new budgets, not when editing)
  useEffect(() => {
    if (!editingBudget && selectedProjectId !== undefined) {
      setProjectId(selectedProjectId);
    }
  }, [selectedProjectId, editingBudget]);

  // Ensure projectId persists after form submission by syncing with parent
  // This ensures the selected project stays even after the form resets
  useEffect(() => {
    if (!editingBudget && selectedProjectId && projectId !== selectedProjectId) {
      setProjectId(selectedProjectId);
    }
  }, [selectedProjectId, projectId, editingBudget]);

  const handleProjectChange = (newProjectId: string | null) => {
    setProjectId(newProjectId);
    onProjectChange?.(newProjectId);
  };

  useEffect(() => {
    if (editingBudget) {
      setCategory(editingBudget.category);
      setAmount(editingBudget.amount.toString());
      setPeriodType(editingBudget.period_type);
      setPeriodStart(editingBudget.period_start);
      setPeriodEnd(editingBudget.period_end);
      setAlertThreshold(editingBudget.alert_threshold.toString());
      setProjectId(editingBudget.project_id || null);
    } else {
      // Set default dates for new budget
      const today = new Date();
      const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      setPeriodStart(startOfMonth.toISOString().split("T")[0]);
      setPeriodEnd(endOfMonth.toISOString().split("T")[0]);
      setCategory(EXPENSE_CATEGORIES[0]);
      setAlertThreshold("80");
      setProjectId(selectedProjectId || null);
    }
  }, [editingBudget, selectedProjectId]);

  const handlePeriodTypeChange = (type: "monthly" | "yearly") => {
    setPeriodType(type);
    const today = new Date();
    if (type === "monthly") {
      const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      setPeriodStart(startOfMonth.toISOString().split("T")[0]);
      setPeriodEnd(endOfMonth.toISOString().split("T")[0]);
    } else {
      const startOfYear = new Date(today.getFullYear(), 0, 1);
      const endOfYear = new Date(today.getFullYear(), 11, 31);
      setPeriodStart(startOfYear.toISOString().split("T")[0]);
      setPeriodEnd(endOfYear.toISOString().split("T")[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const validated = budgetSchema.parse({
        category,
        amount: parseFloat(amount),
        period_type: periodType,
        period_start: periodStart,
        period_end: periodEnd,
        alert_threshold: parseFloat(alertThreshold),
      });

      if (editingBudget) {
        const updatedBudget: Budget = {
          ...editingBudget,
          ...validated,
          project_id: projectId || null,
        };

        // Optimistic update - update UI immediately
        queryClient.setQueryData<Budget[]>(["budgets"], (old) => {
          if (!old) return old;
          return old.map((b) => (b.id === editingBudget.id ? updatedBudget : b));
        });

        // Invalidate budget statuses immediately
        queryClient.invalidateQueries({ queryKey: ["budgetStatuses"] });

        await updateBudget(editingBudget.id, { ...validated, project_id: projectId || null });
        toast({
          title: "Budget updated",
          description: "Budget has been updated successfully.",
        });
        // Refetch to ensure consistency
        queryClient.invalidateQueries({ queryKey: ["budgets"] });
        onCancel?.();
      } else {
        // Optimistic update for new budget - add to UI immediately
        const newBudget: Budget = {
          id: "temp-" + Date.now(), // Temporary ID
          ...validated,
          project_id: projectId || null,
          user_id: undefined,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };

        queryClient.setQueryData<Budget[]>(["budgets"], (old) => {
          return old ? [newBudget, ...old] : [newBudget];
        });

        // Invalidate budget statuses immediately
        queryClient.invalidateQueries({ queryKey: ["budgetStatuses"] });

        const createdBudget = await addBudget({ ...validated, project_id: projectId || null });
        
        // Replace temporary budget with real one
        queryClient.setQueryData<Budget[]>(["budgets"], (old) => {
          if (!old) return [createdBudget];
          return old.map((b) => (b.id === newBudget.id ? createdBudget : b));
        });

        toast({
          title: "Budget created",
          description: "Budget has been created successfully.",
        });
        setCategory(EXPENSE_CATEGORIES[0]);
        setAmount("");
        setAlertThreshold("80");
        // Don't reset projectId - keep it selected for next budget
      }

      // Refetch to ensure consistency
      queryClient.invalidateQueries({ queryKey: ["budgets"] });
      queryClient.invalidateQueries({ queryKey: ["budgetStatuses"] });
      onBudgetAdded();
    } catch (error: any) {
      console.error("Budget form error:", error);
      if (error instanceof z.ZodError) {
        toast({
          title: "Validation error",
          description: error.errors[0].message,
          variant: "destructive",
        });
      } else {
        const errorMessage = error?.message || error?.details || (editingBudget ? "Failed to update budget." : "Failed to create budget.");
        toast({
          title: "Error",
          description: errorMessage,
          variant: "destructive",
        });
      }
      // Rollback optimistic update on error
      queryClient.invalidateQueries({ queryKey: ["budgets"] });
      queryClient.invalidateQueries({ queryKey: ["budgetStatuses"] });
    } finally {
      setIsSubmitting(false);
    }
  };

  const formContent = (
    <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        {projects.length > 0 && (
          <div className="sm:col-span-2">
            <Label htmlFor="project" className="text-sm font-medium text-foreground mb-1.5 block">
              Project (Optional)
            </Label>
            <Select value={projectId || "none"} onValueChange={(v) => handleProjectChange(v === "none" ? null : v)}>
              <SelectTrigger className="h-10 sm:h-11 text-base sm:text-sm">
                <SelectValue placeholder="No project" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No project</SelectItem>
                {projects.map((project) => (
                  <SelectItem key={project.id} value={project.id} className="text-base sm:text-sm">
                    {project.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground mt-1">
              Add this budget to a project to share it with others
            </p>
          </div>
        )}

        <div className="sm:col-span-2">
          <Label htmlFor="category" className="text-sm font-medium text-foreground mb-1.5 block">
            Category
          </Label>
          <Select value={category} onValueChange={setCategory} required>
            <SelectTrigger className="h-10 sm:h-11 text-base sm:text-sm">
              <SelectValue placeholder="Select category" />
            </SelectTrigger>
            <SelectContent>
              {EXPENSE_CATEGORIES.map((cat) => (
                <SelectItem key={cat} value={cat} className="text-base sm:text-sm">
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="sm:col-span-1">
          <Label htmlFor="amount" className="text-sm font-medium text-foreground mb-1.5 block">
            Budget Amount (UGX)
          </Label>
          <Input
            id="amount"
            type="number"
            placeholder="0"
            min="0"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
            className="h-10 sm:h-11 text-base sm:text-sm"
          />
        </div>

        <div className="sm:col-span-1">
          <Label htmlFor="period_type" className="text-sm font-medium text-foreground mb-1.5 block">
            Period Type
          </Label>
          <Select value={periodType} onValueChange={(v) => handlePeriodTypeChange(v as "monthly" | "yearly")} required>
            <SelectTrigger className="h-10 sm:h-11 text-base sm:text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="monthly">Monthly</SelectItem>
              <SelectItem value="yearly">Yearly</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="sm:col-span-1">
          <Label htmlFor="period_start" className="text-sm font-medium text-foreground mb-1.5 block">
            Start Date
          </Label>
          <Input
            id="period_start"
            type="date"
            value={periodStart}
            onChange={(e) => setPeriodStart(e.target.value)}
            required
            className="h-10 sm:h-11 text-base sm:text-sm"
          />
        </div>

        <div className="sm:col-span-1">
          <Label htmlFor="period_end" className="text-sm font-medium text-foreground mb-1.5 block">
            End Date
          </Label>
          <Input
            id="period_end"
            type="date"
            value={periodEnd}
            onChange={(e) => setPeriodEnd(e.target.value)}
            required
            className="h-10 sm:h-11 text-base sm:text-sm"
          />
        </div>

        <div className="sm:col-span-2">
          <Label htmlFor="alert_threshold" className="text-sm font-medium text-foreground mb-1.5 block">
            Alert Threshold (%)
          </Label>
          <Input
            id="alert_threshold"
            type="number"
            placeholder="80"
            min="0"
            max="100"
            step="1"
            value={alertThreshold}
            onChange={(e) => setAlertThreshold(e.target.value)}
            required
            className="h-10 sm:h-11 text-base sm:text-sm"
          />
          <p className="text-xs text-muted-foreground mt-1">
            Get notified when spending reaches this percentage of budget
          </p>
        </div>
      </div>

      <div className="flex gap-2 sm:gap-3 pt-2">
        {editingBudget && onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isSubmitting}
            className="flex-1 h-11 sm:h-12"
          >
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          className={`${editingBudget ? "flex-1" : "w-full"} h-11 sm:h-12 text-base sm:text-sm font-medium`}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              {editingBudget ? "Updating..." : "Creating..."}
            </>
          ) : (
            <>
              <Plus className="mr-2 h-4 w-4" />
              {editingBudget ? "Update Budget" : "Create Budget"}
            </>
          )}
        </Button>
      </div>
    </form>
  );

  if (editingBudget) {
    return (
      <Dialog open={true} onOpenChange={() => onCancel?.()}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg">Edit Budget</DialogTitle>
          </DialogHeader>
          {formContent}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Card className="p-3 sm:p-4">
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <Button
            variant="ghost"
            className="w-full justify-between p-0 h-auto hover:bg-transparent mb-3 sm:mb-4"
          >
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-primary" />
              <h2 className="text-base sm:text-lg font-semibold text-foreground">Budget Planning</h2>
            </div>
            <ChevronDown
              className={cn(
                "h-4 w-4 text-muted-foreground transition-transform duration-200",
                isOpen && "transform rotate-180"
              )}
            />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="space-y-3 sm:space-y-4">
          {formContent}
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}

