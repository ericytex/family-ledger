import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus } from "lucide-react";
import { INCOME_CATEGORIES, EXPENSE_CATEGORIES, addTransaction } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";

const transactionSchema = z.object({
  description: z.string().trim().min(1, "Description is required").max(200, "Description too long"),
  amount: z.number().positive("Amount must be positive").max(999999999, "Amount too large"),
  category: z.string().min(1, "Category is required"),
  type: z.enum(["income", "expense"]),
});

export function TransactionForm({ onTransactionAdded }: { onTransactionAdded: () => void }) {
  const [type, setType] = useState<"income" | "expense">("expense");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const categories = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const validated = transactionSchema.parse({
        description,
        amount: parseFloat(amount),
        category,
        type,
      });

      await addTransaction({
        description: validated.description,
        amount: validated.amount,
        category: validated.category,
        type: validated.type,
        date: new Date().toISOString().split("T")[0],
      });

      toast({
        title: "Transaction added",
        description: `${validated.type === "income" ? "Income" : "Expense"} recorded successfully.`,
      });

      setDescription("");
      setAmount("");
      setCategory(categories[0]);
      onTransactionAdded();
    } catch (error) {
      if (error instanceof z.ZodError) {
        toast({
          title: "Validation error",
          description: error.errors[0].message,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Error",
          description: "Failed to add transaction. Please try again.",
          variant: "destructive",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="p-4 sm:p-6">
      <h2 className="text-base sm:text-lg font-semibold text-foreground mb-3 sm:mb-4 border-b pb-2">
        Add Transaction
      </h2>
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
        </div>

        <Button
          type="submit"
          className="w-full h-11 sm:h-12 text-base sm:text-sm font-medium"
          disabled={isSubmitting}
        >
          <Plus className="mr-2 h-4 w-4" />
          Add Record
        </Button>
      </form>
    </Card>
  );
}
