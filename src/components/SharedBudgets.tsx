import { useState, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, Eye, CheckCircle2, AlertTriangle, XCircle, ChevronLeft, ChevronRight, Pencil } from "lucide-react";
import { getSharedBudgets, Budget, getSharedBudgetStatuses, BudgetStatus } from "@/lib/supabase";
import { useQuery } from "@tanstack/react-query";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "@/components/ui/pagination";

interface SharedBudgetsProps {
  onEditBudget?: (budget: Budget) => void;
}

export function SharedBudgets({ onEditBudget }: SharedBudgetsProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { data: sharedBudgets = [], isLoading: budgetsLoading } = useQuery({
    queryKey: ["sharedBudgets"],
    queryFn: getSharedBudgets,
  });

  const { data: sharedStatuses = [], isLoading: statusesLoading } = useQuery({
    queryKey: ["sharedBudgetStatuses"],
    queryFn: getSharedBudgetStatuses,
  });

  const isLoading = budgetsLoading || statusesLoading;

  // Pagination logic
  const paginatedStatuses = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    return sharedStatuses.slice(startIndex, endIndex);
  }, [sharedStatuses, currentPage, pageSize]);

  const totalPages = Math.ceil(sharedStatuses.length / pageSize);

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

  if (isLoading) {
    return (
      <Card className="p-4 sm:p-6">
        <p className="text-muted-foreground">Loading shared budgets...</p>
      </Card>
    );
  }

  if (sharedBudgets.length === 0) {
    return (
      <Card className="p-4 sm:p-6">
        <div className="flex items-center gap-2 mb-2">
          <Users className="h-5 w-5 text-primary" />
          <h2 className="text-base sm:text-lg font-semibold text-foreground">Shared Budgets</h2>
        </div>
        <p className="text-muted-foreground text-sm">
          No budgets have been shared with you yet. Ask budget owners to share their budgets using your unique handle.
        </p>
      </Card>
    );
  }

  const totalBudgetAmount = sharedStatuses.reduce((sum, s) => sum + s.budget.amount, 0);
  const totalSpentAmount = sharedStatuses.reduce((sum, s) => sum + s.spent, 0);
  const totalRemainingAmount = totalBudgetAmount - totalSpentAmount;

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex items-center gap-2 mb-4">
        <Users className="h-5 w-5 text-primary" />
        <h2 className="text-base sm:text-lg font-semibold text-foreground">Shared Budgets</h2>
        <Badge variant="secondary" className="ml-auto">
          {sharedBudgets.length}
        </Badge>
      </div>
      <p className="text-sm text-muted-foreground mb-4 flex items-center gap-2">
        <Eye className="h-4 w-4" />
        View-only access to budgets shared with you for transparency and collaboration
      </p>

      <div className="space-y-4">
        {/* Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-muted/50 rounded-lg p-3 border">
            <div className="text-xs text-muted-foreground mb-1">Total Budget</div>
            <div className="text-lg font-bold text-foreground">
              {formatCurrency(totalBudgetAmount)}
            </div>
          </div>
          <div className="bg-muted/50 rounded-lg p-3 border">
            <div className="text-xs text-muted-foreground mb-1">Total Spent</div>
            <div className="text-lg font-bold text-foreground">
              {formatCurrency(totalSpentAmount)}
            </div>
          </div>
          <div className="bg-muted/50 rounded-lg p-3 border">
            <div className="text-xs text-muted-foreground mb-1">Total Remaining</div>
            <div className={cn(
              "text-lg font-bold",
              totalRemainingAmount < 0 ? "text-red-600 dark:text-red-400" : "text-green-600 dark:text-green-400"
            )}>
              {formatCurrency(totalRemainingAmount)}
            </div>
          </div>
          <div className="bg-muted/50 rounded-lg p-3 border">
            <div className="text-xs text-muted-foreground mb-1">Active Budgets</div>
            <div className="text-lg font-bold text-foreground">
              {sharedStatuses.length}
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="text-xs font-medium uppercase tracking-wider px-4 py-3 w-[1%]"></TableHead>
                  <TableHead className="text-xs font-medium uppercase tracking-wider px-4 py-3">Category</TableHead>
                <TableHead className="text-xs font-medium uppercase tracking-wider px-4 py-3 hidden md:table-cell">Period</TableHead>
                <TableHead className="text-xs font-medium uppercase tracking-wider text-right px-4 py-3">Budget</TableHead>
                <TableHead className="text-xs font-medium uppercase tracking-wider text-right px-4 py-3">Spent</TableHead>
                <TableHead className="text-xs font-medium uppercase tracking-wider text-right px-4 py-3">Remaining</TableHead>
                <TableHead className="text-xs font-medium uppercase tracking-wider px-4 py-3">Progress</TableHead>
                <TableHead className="text-xs font-medium uppercase tracking-wider text-center px-4 py-3">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedStatuses.map((status, index) => (
                <TableRow
                  key={status.budget.id}
                  className={cn(
                    "transition-colors group",
                    index % 2 === 0 ? "bg-background" : "bg-muted/10",
                    "hover:bg-muted/50"
                  )}
                >
                  <TableCell className={cn("px-0 py-0 w-[1%] rounded-l-lg", getStatusColor(status.status))}>
                    <div className="h-full w-1.5"></div>
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-foreground">{status.budget.category}</span>
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-xs border-current",
                          getStatusTextColor(status.status)
                        )}
                      >
                        {getStatusIcon(status.status)}
                        <span className="ml-1">{getStatusBadge(status.status)}</span>
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell className="px-4 py-3 text-sm text-muted-foreground hidden md:table-cell">
                    {new Date(status.budget.period_start).toLocaleDateString()} - {new Date(status.budget.period_end).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-right font-semibold">
                    {formatCurrency(status.budget.amount)}
                  </TableCell>
                  <TableCell className={cn("px-4 py-3 text-right font-semibold", getStatusTextColor(status.status))}>
                    {formatCurrency(status.spent)}
                  </TableCell>
                  <TableCell className={cn(
                    "px-4 py-3 text-right font-semibold",
                    status.remaining < 0 ? "text-red-600 dark:text-red-400" : "text-green-600 dark:text-green-400"
                  )}>
                    {formatCurrency(status.remaining)}
                    {status.remaining < 0 && (
                      <span className="block text-xs text-muted-foreground mt-0.5">
                        (Over by {formatCurrency(Math.abs(status.remaining))})
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Progress</span>
                        <span className={cn("font-medium", getStatusTextColor(status.status))}>
                          {status.percentage.toFixed(1)}%
                        </span>
                      </div>
                      <Progress
                        value={Math.min(status.percentage, 100)}
                        className={cn(
                          "h-2",
                          status.status === "over" && "[&>div]:bg-red-600 dark:[&>div]:bg-red-400",
                          status.status === "warning" && "[&>div]:bg-yellow-600 dark:[&>div]:bg-yellow-400",
                          status.status === "under" && "[&>div]:bg-green-600 dark:[&>div]:bg-green-400"
                        )}
                      />
                    </div>
                  </TableCell>
                  <TableCell className="text-center px-2 sm:px-4">
                    {status.can_edit && onEditBudget ? (
                      <div className="flex justify-center gap-1 sm:gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => onEditBudget(status.budget)}
                          className="text-primary/60 hover:text-primary hover:bg-primary/10 h-8 w-8 sm:h-9 sm:w-9"
                          title="Edit budget"
                        >
                          <Pencil className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                        </Button>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">View only</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        {sharedStatuses.length > pageSize && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>
                Showing {(currentPage - 1) * pageSize + 1} to {Math.min(currentPage * pageSize, sharedStatuses.length)} of {sharedStatuses.length} budgets
              </span>
              <div className="flex items-center gap-2">
                <span className="text-xs">Show:</span>
                <Select value={pageSize.toString()} onValueChange={(v) => { setPageSize(Number(v)); setCurrentPage(1); }}>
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
                onClick={() => setCurrentPage(currentPage - 1)}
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
                      onClick={() => setCurrentPage(pageNum)}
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
                onClick={() => setCurrentPage(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="h-8 px-3"
              >
                Next
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

