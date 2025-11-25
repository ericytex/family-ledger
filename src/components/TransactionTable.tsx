import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Trash2, Pencil, Users } from "lucide-react";
import { Transaction, deleteTransaction, updateTransaction, deleteAllTransactions, INCOME_CATEGORIES, EXPENSE_CATEGORIES } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { z } from "zod";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";

interface TransactionTableProps {
  transactions: Transaction[];
  onTransactionDeleted: () => void;
  onTransactionUpdated: () => void;
}

const transactionSchema = z.object({
  description: z.string().trim().min(1, "Description is required").max(200, "Description too long"),
  amount: z.number().positive("Amount must be positive").max(999999999, "Amount too large"),
  category: z.string().min(1, "Category is required"),
  type: z.enum(["income", "expense"]),
  date: z.string().min(1, "Date is required"),
});

export function TransactionTable({ transactions, onTransactionDeleted, onTransactionUpdated }: TransactionTableProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [editType, setEditType] = useState<"income" | "expense">("expense");
  const [editDescription, setEditDescription] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editDate, setEditDate] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeletingAll, setIsDeletingAll] = useState(false);

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this record?")) return;

    // Find the transaction being deleted
    const transactionToDelete = transactions.find((tx) => tx.id === id);
    if (!transactionToDelete) return;

    // Optimistic update - remove from UI immediately
    queryClient.setQueryData<Transaction[]>(["transactions"], (old) => {
      if (!old) return old;
      return old.filter((tx) => tx.id !== id);
    });

    // Optimistically update summary immediately
    queryClient.setQueryData<{ income: number; expenses: number; balance: number }>(["summary"], (old) => {
      if (!old) return old;
      const amount = Number(transactionToDelete.amount);
      if (transactionToDelete.type === "income" && !transactionToDelete.is_shared) {
        return {
          income: Math.max(0, old.income - amount),
          expenses: old.expenses,
          balance: old.balance + amount,
        };
      } else if (transactionToDelete.type === "expense" && !transactionToDelete.is_shared) {
        return {
          income: old.income,
          expenses: Math.max(0, old.expenses - amount),
          balance: old.balance - amount,
        };
      }
      return old;
    });

    // Force immediate refetch of all related queries
    await Promise.all([
      queryClient.refetchQueries({ queryKey: ["summary"] }),
      queryClient.refetchQueries({ queryKey: ["categoryBreakdown"] }),
    ]);

    try {
      await deleteTransaction(id);
      toast({
        title: "Transaction deleted",
        description: "The record has been removed.",
      });
      // Refetch to ensure consistency
      await queryClient.refetchQueries({ queryKey: ["transactions"] });
      onTransactionDeleted();
    } catch (error: any) {
      // Rollback optimistic updates on error
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      
      // Rollback on error - refetch everything
      await Promise.all([
        queryClient.refetchQueries({ queryKey: ["transactions"] }),
        queryClient.refetchQueries({ queryKey: ["summary"] }),
        queryClient.refetchQueries({ queryKey: ["categoryBreakdown"] }),
      ]);
      
      const errorMessage = error?.message || "Failed to delete transaction.";
      console.error("Delete transaction error:", error);
      
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const handleEdit = (transaction: Transaction) => {
    setEditingTransaction(transaction);
    setEditType(transaction.type);
    setEditDescription(transaction.description);
    setEditAmount(transaction.amount.toString());
    setEditCategory(transaction.category);
    setEditDate(transaction.date);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTransaction) return;

    setIsSubmitting(true);

    try {
      const validated = transactionSchema.parse({
        description: editDescription,
        amount: parseFloat(editAmount),
        category: editCategory,
        type: editType,
        date: editDate,
      });

      const updatedTransaction: Transaction = {
        ...editingTransaction,
        ...validated,
        project_id: editingTransaction.project_id || null, // Preserve project_id
      };

      // Optimistic update - update UI immediately
      queryClient.setQueryData<Transaction[]>(["transactions"], (old) => {
        if (!old) return old;
        return old.map((tx) => (tx.id === editingTransaction.id ? updatedTransaction : tx));
      });

      // Force immediate refetch of summary and category breakdown
      await Promise.all([
        queryClient.refetchQueries({ queryKey: ["summary"] }),
        queryClient.refetchQueries({ queryKey: ["categoryBreakdown"] }),
      ]);

      await updateTransaction(editingTransaction.id, {
        description: validated.description,
        amount: validated.amount,
        category: validated.category,
        type: validated.type,
        date: validated.date,
        project_id: editingTransaction.project_id || null, // Preserve project_id
        user_id: editingTransaction.user_id, // Preserve user_id
      });

      toast({
        title: "Transaction updated",
        description: "The record has been updated successfully.",
      });

      setEditingTransaction(null);
      // Force immediate refetch to ensure consistency
      await Promise.all([
        queryClient.refetchQueries({ queryKey: ["transactions"] }),
        queryClient.refetchQueries({ queryKey: ["summary"] }),
        queryClient.refetchQueries({ queryKey: ["categoryBreakdown"] }),
      ]);
      onTransactionUpdated();
    } catch (error) {
      // Rollback on error - force refetch
      await Promise.all([
        queryClient.refetchQueries({ queryKey: ["transactions"] }),
        queryClient.refetchQueries({ queryKey: ["summary"] }),
        queryClient.refetchQueries({ queryKey: ["categoryBreakdown"] }),
      ]);
      
      if (error instanceof z.ZodError) {
        toast({
          title: "Validation error",
          description: error.errors[0].message,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Error",
          description: "Failed to update transaction. Please try again.",
          variant: "destructive",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const editCategories = editType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const formatCurrency = (amount: number) => {
    return `UGX ${amount.toLocaleString("en-US")}`;
  };

  const handleDeleteAll = async () => {
    setIsDeletingAll(true);
    
    try {
      // Filter out shared transactions - only delete own transactions
      const ownTransactions = transactions.filter(tx => !tx.is_shared);
      
      if (ownTransactions.length === 0) {
        toast({
          title: "No transactions to delete",
          description: "You can only delete your own transactions.",
        });
        setIsDeletingAll(false);
        return;
      }

      // Delete from database
      await deleteAllTransactions();
      
      // Optimistic update - clear from UI immediately
      queryClient.setQueryData<Transaction[]>(["transactions"], (old) => {
        if (!old) return old;
        // Keep shared transactions, remove own transactions
        return old.filter(tx => tx.is_shared);
      });

      // Optimistically update summary
      queryClient.setQueryData<{ income: number; expenses: number; balance: number }>(["summary"], () => ({
        income: 0,
        expenses: 0,
        balance: 0,
      }));

      // Force refetch to ensure consistency
      await Promise.all([
        queryClient.refetchQueries({ queryKey: ["transactions"] }),
        queryClient.refetchQueries({ queryKey: ["summary"] }),
        queryClient.refetchQueries({ queryKey: ["categoryBreakdown"] }),
      ]);
      
      toast({
        title: "All transactions deleted",
        description: `All ${ownTransactions.length} of your transactions have been permanently deleted.`,
      });

      onTransactionDeleted();
    } catch (error: any) {
      console.error("Error deleting all transactions:", error);
      
      // Force refetch to get actual state
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["summary"] });
      queryClient.invalidateQueries({ queryKey: ["categoryBreakdown"] });
      
      toast({
        title: "Error",
        description: error.message || "Failed to delete all transactions. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsDeletingAll(false);
    }
  };

  // Count only own transactions (not shared ones)
  const ownTransactionsCount = transactions.filter(tx => !tx.is_shared).length;

  return (
    <Card className="overflow-hidden">
      <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-border flex justify-between items-center">
        <div className="flex items-center gap-2">
          <h2 className="text-base sm:text-lg font-semibold text-foreground">Database Records</h2>
          {transactions.some((tx) => tx.is_shared) && (
            <Badge variant="outline" className="text-xs flex items-center gap-1">
              <Users className="h-3 w-3" />
              Shared
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <Badge variant="secondary" className="font-medium text-xs sm:text-sm">
            {transactions.length} items
          </Badge>
          {ownTransactionsCount > 0 && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm" className="h-8 px-3" disabled={isDeletingAll}>
                  <Trash2 className="h-4 w-4 mr-2" /> Clear All
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This action cannot be undone. This will permanently delete all {ownTransactionsCount} of your transactions.
                    Shared transactions from other users will not be affected.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDeleteAll} disabled={isDeletingAll}>
                    {isDeletingAll ? "Deleting..." : "Delete All"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>

      <div className="overflow-x-auto -mx-4 sm:mx-0">
        <div className="inline-block min-w-full align-middle">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="text-xs font-medium uppercase tracking-wider px-3 sm:px-4">Date</TableHead>
                  <TableHead className="text-xs font-medium uppercase tracking-wider px-3 sm:px-4">Description</TableHead>
                  <TableHead className="text-xs font-medium uppercase tracking-wider px-3 sm:px-4 hidden sm:table-cell">Category</TableHead>
                  <TableHead className="text-xs font-medium uppercase tracking-wider text-right px-3 sm:px-4">Amount</TableHead>
                  <TableHead className="text-xs font-medium uppercase tracking-wider text-center px-3 sm:px-4 w-20 sm:w-auto">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-8 text-center text-muted-foreground px-4">
                      Database is empty.
                    </TableCell>
                  </TableRow>
                ) : (
                  transactions.map((tx) => (
                    <TableRow 
                      key={tx.id} 
                      className={cn(
                        "hover:bg-muted/30 transition-colors",
                        tx.is_shared && "bg-muted/20"
                      )}
                    >
                      <TableCell className="text-xs sm:text-sm text-muted-foreground whitespace-nowrap px-3 sm:px-4">
                        <div className="flex items-center gap-2">
                          {new Date(tx.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                          {tx.is_shared && (
                            <Badge variant="outline" className="text-xs h-4 px-1.5">
                              <Users className="h-2.5 w-2.5 mr-1" />
                              Shared
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs sm:text-sm font-medium text-foreground px-3 sm:px-4 max-w-[120px] sm:max-w-none truncate sm:truncate-none">
                        {tx.description}
                      </TableCell>
                      <TableCell className="text-xs sm:text-sm px-3 sm:px-4 hidden sm:table-cell">
                        <Badge
                          variant={tx.type === "income" ? "default" : "secondary"}
                          className={tx.type === "income" ? "bg-success/10 text-success hover:bg-success/20 text-xs" : "text-xs"}
                        >
                          {tx.category}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs sm:text-sm font-bold text-right whitespace-nowrap px-3 sm:px-4">
                        <div className="flex flex-col sm:block">
                          <span className={tx.type === "income" ? "text-success" : "text-danger"}>
                            {tx.type === "income" ? "+" : "-"}
                            {formatCurrency(tx.amount)}
                          </span>
                          <Badge
                            variant={tx.type === "income" ? "default" : "secondary"}
                            className={cn(
                              "sm:hidden mt-1 text-xs",
                              tx.type === "income" ? "bg-success/10 text-success hover:bg-success/20" : ""
                            )}
                          >
                            {tx.category}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell className="text-center px-2 sm:px-4">
                        {!tx.is_shared || tx.can_edit ? (
                          <div className="flex justify-center gap-1 sm:gap-2">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleEdit(tx)}
                              className="text-primary/60 hover:text-primary hover:bg-primary/10 h-8 w-8 sm:h-9 sm:w-9"
                            >
                              <Pencil className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                            </Button>
                            {!tx.is_shared && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDelete(tx.id)}
                                className="text-danger/60 hover:text-danger hover:bg-danger/10 h-8 w-8 sm:h-9 sm:w-9"
                              >
                                <Trash2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                              </Button>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">View only</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>

      {/* Edit Dialog */}
      <Dialog open={editingTransaction !== null} onOpenChange={(open) => !open && setEditingTransaction(null)}>
        <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg">Edit Transaction</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleEditSubmit} className="space-y-3 sm:space-y-4">
            <RadioGroup
              value={editType}
              onValueChange={(value) => {
                setEditType(value as "income" | "expense");
                setEditCategory(value === "income" ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
              }}
              className="flex gap-4 sm:gap-6"
            >
              <div className="flex items-center gap-2">
                <RadioGroupItem value="income" id="edit-income" className="border-success text-success w-5 h-5" />
                <Label htmlFor="edit-income" className="font-medium cursor-pointer text-sm sm:text-base">Income</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="expense" id="edit-expense" className="border-danger text-danger w-5 h-5" />
                <Label htmlFor="edit-expense" className="font-medium cursor-pointer text-sm sm:text-base">Expense</Label>
              </div>
            </RadioGroup>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div className="sm:col-span-1">
                <Label htmlFor="edit-description" className="text-sm font-medium text-foreground mb-1.5 block">
                  Description
                </Label>
                <Input
                  id="edit-description"
                  placeholder="e.g. Salary, Milk, School Fees"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  required
                  maxLength={200}
                  className="h-10 sm:h-11 text-base sm:text-sm"
                />
              </div>

              <div className="sm:col-span-1">
                <Label htmlFor="edit-amount" className="text-sm font-medium text-foreground mb-1.5 block">
                  Amount (UGX)
                </Label>
                <Input
                  id="edit-amount"
                  type="number"
                  placeholder="0"
                  min="0"
                  step="0.01"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  required
                  className="h-10 sm:h-11 text-base sm:text-sm"
                />
              </div>

              <div className="sm:col-span-1">
                <Label htmlFor="edit-date" className="text-sm font-medium text-foreground mb-1.5 block">
                  Date
                </Label>
                <Input
                  id="edit-date"
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  required
                  className="h-10 sm:h-11 text-base sm:text-sm"
                />
              </div>

              <div className="sm:col-span-1">
                <Label htmlFor="edit-category" className="text-sm font-medium text-foreground mb-1.5 block">
                  Category
                </Label>
                <Select value={editCategory} onValueChange={setEditCategory} required>
                  <SelectTrigger className="h-10 sm:h-11 text-base sm:text-sm">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {editCategories.map((cat) => (
                      <SelectItem key={cat} value={cat} className="text-base sm:text-sm">
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter className="flex-col sm:flex-row gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingTransaction(null)}
                disabled={isSubmitting}
                className="w-full sm:w-auto h-11 sm:h-10"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto h-11 sm:h-10">
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
