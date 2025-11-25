import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getAllBudgetStatuses, getBudgets, Budget, deleteAllBudgets, BudgetStatus, deleteBudget } from "@/lib/supabase";
import { AlertCircle, Trash2, Pencil, CheckCircle2, AlertTriangle, XCircle, ChevronLeft, ChevronRight } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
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
import { useToast } from "@/hooks/use-toast";

interface BudgetListProps {
  onBudgetDeleted: () => void;
  onEditBudget: (budget: Budget) => void;
}

export function BudgetList({ onBudgetDeleted, onEditBudget }: BudgetListProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isDeletingAll, setIsDeletingAll] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  
  const { data: budgetStatuses = [], isLoading } = useQuery({
    queryKey: ["budgetStatuses"],
    queryFn: getAllBudgetStatuses,
    staleTime: 30000, // Cache for 30 seconds
  });

  const { data: allBudgets = [] } = useQuery({
    queryKey: ["budgets"],
    queryFn: getBudgets,
  });

  const handleDeleteAll = async () => {
    setIsDeletingAll(true);
    
    try {
      // Delete from database first
      await deleteAllBudgets();
      
      // Then clear from UI
      queryClient.setQueryData<Budget[]>(["budgets"], []);
      queryClient.setQueryData(["budgetStatuses"], []);
      
      // Force refetch to ensure consistency
      await Promise.all([
        queryClient.refetchQueries({ queryKey: ["budgets"] }),
        queryClient.refetchQueries({ queryKey: ["budgetStatuses"] }),
      ]);
      
      toast({
        title: "All budgets deleted",
        description: "All your budgets have been permanently deleted.",
      });

      onBudgetDeleted();
    } catch (error: any) {
      console.error("Error deleting all budgets:", error);
      
      // Force refetch to get actual state
      queryClient.invalidateQueries({ queryKey: ["budgets"] });
      queryClient.invalidateQueries({ queryKey: ["budgetStatuses"] });
      
      toast({
        title: "Error",
        description: error.message || "Failed to delete all budgets. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsDeletingAll(false);
    }
  };

  const overBudget = budgetStatuses.filter((bs) => bs.status === "over");
  const warningBudgets = budgetStatuses.filter((bs) => bs.status === "warning");
  const onTrackBudgets = budgetStatuses.filter((bs) => bs.status === "under");

  // Pagination logic
  const totalPages = Math.ceil(budgetStatuses.length / pageSize);
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = startIndex + pageSize;
  const paginatedStatuses = useMemo(() => {
    return budgetStatuses.slice(startIndex, endIndex);
  }, [budgetStatuses, startIndex, endIndex]);

  // Filter paginated results by tab
  const paginatedOverBudget = useMemo(() => {
    return overBudget.slice(startIndex, endIndex);
  }, [overBudget, startIndex, endIndex]);

  const paginatedWarningBudgets = useMemo(() => {
    return [...warningBudgets, ...overBudget].slice(startIndex, endIndex);
  }, [warningBudgets, overBudget, startIndex, endIndex]);

  const paginatedOnTrackBudgets = useMemo(() => {
    return onTrackBudgets.slice(startIndex, endIndex);
  }, [onTrackBudgets, startIndex, endIndex]);

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
    // Scroll to top of table
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handlePageSizeChange = (newSize: string) => {
    setPageSize(Number(newSize));
    setCurrentPage(1); // Reset to first page when changing page size
  };

  // Budget Status Table Component
  const BudgetStatusTable = ({ budgetStatuses, onBudgetDeleted, onEditBudget }: {
    budgetStatuses: BudgetStatus[];
    onBudgetDeleted: () => void;
    onEditBudget: (budget: Budget) => void;
  }) => {
    const tableToast = useToast();
    const tableQueryClient = useQueryClient();
    const [deletingId, setDeletingId] = useState<string | null>(null);

    const formatCurrency = (amount: number) => {
      return `UGX ${amount.toLocaleString("en-US")}`;
    };

    const getStatusColor = (status: "under" | "warning" | "over") => {
      switch (status) {
        case "over":
          return "bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900";
        case "warning":
          return "bg-yellow-50 dark:bg-yellow-950/20 border-yellow-200 dark:border-yellow-900";
        default:
          return "bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-900";
      }
    };

    const getStatusTextColor = (status: "under" | "warning" | "over") => {
      switch (status) {
        case "over":
          return "text-red-700 dark:text-red-400";
        case "warning":
          return "text-yellow-700 dark:text-yellow-400";
        default:
          return "text-green-700 dark:text-green-400";
      }
    };

    const getStatusIcon = (status: "under" | "warning" | "over") => {
      switch (status) {
        case "over":
          return <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />;
        case "warning":
          return <AlertTriangle className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />;
        default:
          return <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />;
      }
    };

    const getStatusBadge = (status: "under" | "warning" | "over") => {
      switch (status) {
        case "over":
          return "Over Budget";
        case "warning":
          return "Warning";
        default:
          return "On Track";
      }
    };

    const handleDelete = async (budgetId: string) => {
      if (!confirm("Delete this budget?")) return;
      setDeletingId(budgetId);

      // Optimistic update
      tableQueryClient.setQueryData<BudgetStatus[]>(["budgetStatuses"], (old) => {
        if (!old) return old;
        return old.filter((bs) => bs.budget.id !== budgetId);
      });

      tableQueryClient.setQueryData<Budget[]>(["budgets"], (old) => {
        if (!old) return old;
        return old.filter((b) => b.id !== budgetId);
      });

      try {
        await deleteBudget(budgetId);
        tableToast({
          title: "Budget deleted",
          description: "Budget has been removed.",
        });
        tableQueryClient.invalidateQueries({ queryKey: ["budgetStatuses"] });
        tableQueryClient.invalidateQueries({ queryKey: ["budgets"] });
        onBudgetDeleted();
      } catch (error: any) {
        tableQueryClient.invalidateQueries({ queryKey: ["budgetStatuses"] });
        tableQueryClient.invalidateQueries({ queryKey: ["budgets"] });
        tableToast({
          title: "Error",
          description: error.message || "Failed to delete budget.",
          variant: "destructive",
        });
      } finally {
        setDeletingId(null);
      }
    };

    return (
      <div className="space-y-4">
        {/* Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-muted/50 rounded-lg p-3 border">
            <div className="text-xs text-muted-foreground mb-1">Total Budget</div>
            <div className="text-lg font-bold text-foreground">
              {formatCurrency(budgetStatuses.reduce((sum, s) => sum + s.budget.amount, 0))}
            </div>
          </div>
          <div className="bg-muted/50 rounded-lg p-3 border">
            <div className="text-xs text-muted-foreground mb-1">Total Spent</div>
            <div className="text-lg font-bold text-foreground">
              {formatCurrency(budgetStatuses.reduce((sum, s) => sum + s.spent, 0))}
            </div>
          </div>
          <div className="bg-muted/50 rounded-lg p-3 border">
            <div className="text-xs text-muted-foreground mb-1">Total Remaining</div>
            <div className={cn(
              "text-lg font-bold",
              budgetStatuses.reduce((sum, s) => sum + s.remaining, 0) < 0 
                ? "text-red-600 dark:text-red-400" 
                : "text-green-600 dark:text-green-400"
            )}>
              {formatCurrency(budgetStatuses.reduce((sum, s) => sum + s.remaining, 0))}
            </div>
          </div>
          <div className="bg-muted/50 rounded-lg p-3 border">
            <div className="text-xs text-muted-foreground mb-1">Active Budgets</div>
            <div className="text-lg font-bold text-foreground">{budgetStatuses.length}</div>
          </div>
        </div>

        {/* Table */}
        <div className="border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  <TableHead className="font-semibold px-4 py-3 min-w-[180px]">Category</TableHead>
                  <TableHead className="font-semibold px-4 py-3 hidden sm:table-cell min-w-[140px]">Period</TableHead>
                  <TableHead className="font-semibold px-4 py-3 text-right min-w-[100px]">Budget</TableHead>
                  <TableHead className="font-semibold px-4 py-3 text-right min-w-[100px]">Spent</TableHead>
                  <TableHead className="font-semibold px-4 py-3 text-right min-w-[100px]">Remaining</TableHead>
                  <TableHead className="font-semibold px-4 py-3 min-w-[150px]">Progress</TableHead>
                  <TableHead className="font-semibold px-4 py-3 text-center w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {budgetStatuses.map((status, index) => (
                  <TableRow
                    key={status.budget.id}
                    className={cn(
                      "transition-all duration-200 border-b",
                      index % 2 === 0 ? "bg-background" : "bg-muted/20",
                      "hover:bg-muted/40",
                      status.status === "over" && "border-l-4 border-l-red-500",
                      status.status === "warning" && "border-l-4 border-l-yellow-500",
                      status.status === "under" && "border-l-4 border-l-green-500"
                    )}
                  >
                    <TableCell className="px-4 py-3">
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center gap-2">
                          {getStatusIcon(status.status)}
                          <span className="font-semibold text-foreground text-sm sm:text-base">
                            {status.budget.category}
                          </span>
                        </div>
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-xs w-fit border-2",
                            status.status === "over" && "bg-red-50 border-red-300 text-red-700 dark:bg-red-950/30 dark:border-red-700 dark:text-red-400",
                            status.status === "warning" && "bg-yellow-50 border-yellow-300 text-yellow-700 dark:bg-yellow-950/30 dark:border-yellow-700 dark:text-yellow-400",
                            status.status === "under" && "bg-green-50 border-green-300 text-green-700 dark:bg-green-950/30 dark:border-green-700 dark:text-green-400"
                          )}
                        >
                          {getStatusBadge(status.status)}
                        </Badge>
                        <div className="text-xs text-muted-foreground sm:hidden">
                          {new Date(status.budget.period_start).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })} - {new Date(status.budget.period_end).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3 hidden sm:table-cell">
                      <div className="text-sm text-muted-foreground">
                        {new Date(status.budget.period_start).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        to {new Date(status.budget.period_end).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <div className="text-right">
                        <div className="font-semibold text-foreground text-sm sm:text-base">
                          {formatCurrency(status.budget.amount)}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <div className="text-right">
                        <div className={cn(
                          "font-semibold text-sm sm:text-base",
                          getStatusTextColor(status.status)
                        )}>
                          {formatCurrency(status.spent)}
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {status.percentage.toFixed(1)}% used
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <div className="text-right">
                        <div className={cn(
                          "font-semibold text-sm sm:text-base",
                          status.remaining < 0 
                            ? "text-red-600 dark:text-red-400" 
                            : "text-green-600 dark:text-green-400"
                        )}>
                          {formatCurrency(status.remaining)}
                        </div>
                        {status.remaining < 0 && (
                          <div className="text-xs text-red-600 dark:text-red-400 mt-0.5">
                            Over by {formatCurrency(Math.abs(status.remaining))}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs text-muted-foreground">Progress</span>
                          <span className={cn(
                            "text-xs font-semibold",
                            getStatusTextColor(status.status)
                          )}>
                            {status.percentage.toFixed(1)}%
                          </span>
                        </div>
                        <Progress
                          value={Math.min(status.percentage, 100)}
                          className={cn(
                            "h-2.5",
                            status.status === "over" && "[&>div]:bg-red-600 dark:[&>div]:bg-red-400",
                            status.status === "warning" && "[&>div]:bg-yellow-600 dark:[&>div]:bg-yellow-400",
                            status.status === "under" && "[&>div]:bg-green-600 dark:[&>div]:bg-green-400"
                          )}
                        />
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => onEditBudget(status.budget)}
                          className="h-8 w-8 text-primary hover:text-primary hover:bg-primary/10"
                          title="Edit budget"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(status.budget.id)}
                          disabled={deletingId === status.budget.id}
                          className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:text-red-300 dark:hover:bg-red-950/20"
                          title="Delete budget"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    );
  };

  if (isLoading) {
    return (
      <Card className="p-4 sm:p-6">
        <p className="text-muted-foreground">Loading budgets...</p>
      </Card>
    );
  }

  if (allBudgets.length === 0) {
    return (
      <Card className="p-4 sm:p-6">
        <h2 className="text-base sm:text-lg font-semibold text-foreground mb-2">Budget Status</h2>
        <p className="text-muted-foreground text-sm">No budgets created yet. Create a budget to start tracking.</p>
      </Card>
    );
  }

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base sm:text-lg font-semibold text-foreground">Budget Status</h2>
        {allBudgets.length > 0 && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="destructive"
                size="sm"
                disabled={isDeletingAll}
                className="h-8 text-xs"
              >
                <Trash2 className="h-3 w-3 mr-1" />
                Clear All
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Clear All Budgets?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete all {allBudgets.length} of your budgets. This action cannot be undone.
                  <br />
                  <br />
                  <strong>Note:</strong> This will only delete your own budgets, not budgets shared with you.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={isDeletingAll}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDeleteAll}
                  disabled={isDeletingAll}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {isDeletingAll ? "Deleting..." : "Delete All"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>

      {/* Alerts */}
      {overBudget.length > 0 && (
        <Alert variant="destructive" className="mb-4">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Over Budget</AlertTitle>
          <AlertDescription>
            {overBudget.length} budget{overBudget.length > 1 ? "s" : ""} exceeded. Review spending immediately.
          </AlertDescription>
        </Alert>
      )}

      {warningBudgets.length > 0 && (
        <Alert className="mb-4 bg-warning/10 border-warning text-warning [&>svg]:text-warning">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Budget Warning</AlertTitle>
          <AlertDescription>
            {warningBudgets.length} budget{warningBudgets.length > 1 ? "s" : ""} approaching limit.
          </AlertDescription>
        </Alert>
      )}

      <Tabs 
        defaultValue="all" 
        className="w-full"
        onValueChange={() => setCurrentPage(1)} // Reset to first page when switching tabs
      >
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="all">All ({budgetStatuses.length})</TabsTrigger>
          <TabsTrigger value="warning">
            Warning ({warningBudgets.length + overBudget.length})
          </TabsTrigger>
          <TabsTrigger value="ontrack">On Track ({onTrackBudgets.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="mt-4">
          {budgetStatuses.length === 0 ? (
            <p className="text-muted-foreground text-sm text-center py-4">No active budgets</p>
          ) : (
            <>
              <BudgetStatusTable
                budgetStatuses={paginatedStatuses}
                onBudgetDeleted={onBudgetDeleted}
                onEditBudget={onEditBudget}
              />
              {budgetStatuses.length > pageSize && (
                <PaginationControls
                  currentPage={currentPage}
                  totalPages={totalPages}
                  totalItems={budgetStatuses.length}
                  pageSize={pageSize}
                  onPageChange={handlePageChange}
                  onPageSizeChange={handlePageSizeChange}
                />
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="warning" className="mt-4">
          {warningBudgets.length === 0 && overBudget.length === 0 ? (
            <p className="text-muted-foreground text-sm text-center py-4">No budgets with warnings</p>
          ) : (
            <>
              <BudgetStatusTable
                budgetStatuses={paginatedWarningBudgets}
                onBudgetDeleted={onBudgetDeleted}
                onEditBudget={onEditBudget}
              />
              {(warningBudgets.length + overBudget.length) > pageSize && (
                <PaginationControls
                  currentPage={currentPage}
                  totalPages={Math.ceil((warningBudgets.length + overBudget.length) / pageSize)}
                  totalItems={warningBudgets.length + overBudget.length}
                  pageSize={pageSize}
                  onPageChange={handlePageChange}
                  onPageSizeChange={handlePageSizeChange}
                />
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="ontrack" className="mt-4">
          {onTrackBudgets.length === 0 ? (
            <p className="text-muted-foreground text-sm text-center py-4">No budgets on track</p>
          ) : (
            <>
              <BudgetStatusTable
                budgetStatuses={paginatedOnTrackBudgets}
                onBudgetDeleted={onBudgetDeleted}
                onEditBudget={onEditBudget}
              />
              {onTrackBudgets.length > pageSize && (
                <PaginationControls
                  currentPage={currentPage}
                  totalPages={Math.ceil(onTrackBudgets.length / pageSize)}
                  totalItems={onTrackBudgets.length}
                  pageSize={pageSize}
                  onPageChange={handlePageChange}
                  onPageSizeChange={handlePageSizeChange}
                />
              )}
            </>
          )}
        </TabsContent>
      </Tabs>
    </Card>
  );
}

// Pagination Controls Component (moved outside to avoid duplicate)
function PaginationControls({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: string) => void;
}) {
  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4 pt-4 border-t">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span>
          Showing {startItem} to {endItem} of {totalItems} budgets
        </span>
        <div className="flex items-center gap-2">
          <span className="text-xs">Show:</span>
          <Select value={pageSize.toString()} onValueChange={onPageSizeChange}>
            <SelectTrigger className="h-8 w-20 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="10">10</SelectItem>
              <SelectItem value="20">20</SelectItem>
              <SelectItem value="50">50</SelectItem>
              <SelectItem value="100">100</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className="h-8 px-3"
        >
          <ChevronLeft className="h-4 w-4 mr-1" />
          Previous
        </Button>
        
        <div className="flex items-center gap-1">
          {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
            let pageNum: number;
            if (totalPages <= 7) {
              pageNum = i + 1;
            } else if (currentPage <= 4) {
              pageNum = i + 1;
            } else if (currentPage >= totalPages - 3) {
              pageNum = totalPages - 6 + i;
            } else {
              pageNum = currentPage - 3 + i;
            }

            return (
              <Button
                key={pageNum}
                variant={currentPage === pageNum ? "default" : "outline"}
                size="sm"
                onClick={() => onPageChange(pageNum)}
                className="h-8 w-8 p-0"
              >
                {pageNum}
              </Button>
            );
          })}
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="h-8 px-3"
        >
          Next
          <ChevronRight className="h-4 w-4 ml-1" />
        </Button>
      </div>
    </div>
  );
}

