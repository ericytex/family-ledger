import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, ChevronDown, Loader2 } from "lucide-react";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { INCOME_CATEGORIES, EXPENSE_CATEGORIES, addTransaction, getProjects, Transaction } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

const transactionSchema = z.object({
  description: z.string().trim().min(1, "Description is required").max(200, "Description too long"),
  amount: z.number().positive("Amount must be positive").max(999999999, "Amount too large"),
  category: z.string().min(1, "Category is required"),
  type: z.enum(["income", "expense"]),
});

export function TransactionForm({ 
  onTransactionAdded, 
  selectedProjectId,
  onProjectChange
}: { 
  onTransactionAdded: () => void;
  selectedProjectId?: string | null;
  onProjectChange?: (projectId: string | null) => void;
}) {
  const [type, setType] = useState<"income" | "expense">("expense");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [projectId, setProjectId] = useState<string | null>(selectedProjectId || null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isOpen, setIsOpen] = useState(false); // Start collapsed by default
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: projects = [] } = useQuery({
    queryKey: ["projects"],
    queryFn: getProjects,
  });

  // Sync with parent selectedProjectId when it changes
  useEffect(() => {
    if (selectedProjectId !== undefined) {
      setProjectId(selectedProjectId);
    }
  }, [selectedProjectId]);

  // Ensure projectId persists after form submission by syncing with parent
  // This ensures the selected project stays even after the form resets
  useEffect(() => {
    if (selectedProjectId && projectId !== selectedProjectId) {
      setProjectId(selectedProjectId);
    }
  }, [selectedProjectId, projectId]);

  const handleProjectChange = (newProjectId: string | null) => {
    setProjectId(newProjectId);
    onProjectChange?.(newProjectId);
  };

  const categories = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    // Show loading state immediately

    try {
      const validated = transactionSchema.parse({
        description,
        amount: parseFloat(amount),
        category,
        type,
      });

      const transactionDate = new Date().toISOString().split("T")[0];

      // Optimistic update - add to UI immediately
      const tempTransaction: Transaction = {
        id: "temp-" + Date.now(),
        ...validated,
        date: transactionDate,
        project_id: projectId || null,
        created_at: new Date().toISOString(),
      };

      queryClient.setQueryData<Transaction[]>(["transactions"], (old) => {
        return old ? [tempTransaction, ...old] : [tempTransaction];
      });

      // Invalidate summary and category breakdown immediately
      queryClient.invalidateQueries({ queryKey: ["summary"] });
      queryClient.invalidateQueries({ queryKey: ["categoryBreakdown"] });

      const createdTransaction = await addTransaction({
        description: validated.description,
        amount: validated.amount,
        category: validated.category,
        type: validated.type,
        date: transactionDate,
        project_id: projectId || null,
      });

      // Replace temporary transaction with real one
      queryClient.setQueryData<Transaction[]>(["transactions"], (old) => {
        if (!old) return [createdTransaction];
        return old.map((tx) => (tx.id === tempTransaction.id ? createdTransaction : tx));
      });

      toast({
        title: "Transaction added",
        description: `${validated.type === "income" ? "Income" : "Expense"} recorded successfully.`,
      });

      setDescription("");
      setAmount("");
      setCategory(categories[0]);
      // Don't reset projectId - keep it selected for next transaction
      
      // Refetch to ensure consistency
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["summary"] });
      queryClient.invalidateQueries({ queryKey: ["categoryBreakdown"] });
      onTransactionAdded();
    } catch (error) {
      if (error instanceof z.ZodError) {
        toast({
          title: "Validation error",
          description: error.errors[0].message,
          variant: "destructive",
        });
      } else {
        console.error("Transaction error:", error);
        const errorMessage = error?.message || error?.details || "Failed to add transaction. Please try again.";
        toast({
          title: "Error",
          description: errorMessage,
          variant: "destructive",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="p-4 sm:p-6">
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <Button
            variant="ghost"
            className="w-full justify-between p-0 h-auto hover:bg-transparent mb-3 sm:mb-4"
          >
            <h2 className="text-base sm:text-lg font-semibold text-foreground border-b pb-2 flex-1 text-left">
              Add Transaction
            </h2>
            <ChevronDown
              className={cn(
                "h-4 w-4 text-muted-foreground transition-transform duration-200 ml-2",
                isOpen && "transform rotate-180"
              )}
            />
          </Button>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
        <RadioGroup
          value={type}
          onValueChange={(value) => {
            setType(value as "income" | "expense");
            setCategory(value === "income" ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
          }}
          className="flex gap-4 sm:gap-6 mb-3 sm:mb-4"
        >
          <div className="flex items-center gap-2">
            <RadioGroupItem value="income" id="income" className="border-success text-success w-5 h-5" />
            <Label htmlFor="income" className="font-medium cursor-pointer text-sm sm:text-base">Income</Label>
          </div>
          <div className="flex items-center gap-2">
            <RadioGroupItem value="expense" id="expense" className="border-danger text-danger w-5 h-5" />
            <Label htmlFor="expense" className="font-medium cursor-pointer text-sm sm:text-base">Expense</Label>
          </div>
        </RadioGroup>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div className="sm:col-span-1">
            <Label htmlFor="description" className="text-sm font-medium text-foreground mb-1.5 block">
              Description
            </Label>
            <Input
              id="description"
              placeholder="e.g. Salary, Milk, School Fees"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              maxLength={200}
              className="h-10 sm:h-11 text-base sm:text-sm"
            />
          </div>

          <div className="sm:col-span-1">
            <Label htmlFor="amount" className="text-sm font-medium text-foreground mb-1.5 block">
              Amount (UGX)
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

          <div className="sm:col-span-2">
            <Label htmlFor="category" className="text-sm font-medium text-foreground mb-1.5 block">
              Category
            </Label>
            <Select value={category} onValueChange={setCategory} required>
              <SelectTrigger className="h-10 sm:h-11 text-base sm:text-sm">
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((cat) => (
                  <SelectItem key={cat} value={cat} className="text-base sm:text-sm">
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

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
                Add this transaction to a project to share it with others
              </p>
            </div>
          )}
        </div>

        <Button
          type="submit"
          className="w-full h-11 sm:h-12 text-base sm:text-sm font-medium"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Adding...
            </>
          ) : (
            <>
              <Plus className="mr-2 h-4 w-4" />
              Add Record
            </>
          )}
        </Button>
      </form>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
