import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Database, TrendingUp, TrendingDown, PiggyBank, RotateCcw } from "lucide-react";
import { SummaryCard } from "@/components/SummaryCard";
import { TransactionForm } from "@/components/TransactionForm";
import { TransactionTable } from "@/components/TransactionTable";
import { ExpenseChart } from "@/components/ExpenseChart";
import { BalanceChart } from "@/components/BalanceChart";
import { Button } from "@/components/ui/button";
import { getTransactions, getSummary, getCategoryBreakdown } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

const Index = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: transactions = [], isLoading: transactionsLoading } = useQuery({
    queryKey: ["transactions"],
    queryFn: getTransactions,
  });

  const { data: summary = { income: 0, expenses: 0, balance: 0 } } = useQuery({
    queryKey: ["summary"],
    queryFn: getSummary,
  });

  const { data: categoryBreakdown = [] } = useQuery({
    queryKey: ["categoryBreakdown"],
    queryFn: getCategoryBreakdown,
  });

  const refreshData = () => {
    queryClient.invalidateQueries({ queryKey: ["transactions"] });
    queryClient.invalidateQueries({ queryKey: ["summary"] });
    queryClient.invalidateQueries({ queryKey: ["categoryBreakdown"] });
  };

  const handleResetData = async () => {
    if (!confirm("This will delete all transactions. Are you sure?")) return;

    try {
      // Delete all transactions
      const { error } = await supabase.from("transactions").delete().neq("id", "00000000-0000-0000-0000-000000000000");

      if (error) throw error;

      toast({
        title: "Database reset",
        description: "All transactions have been deleted.",
      });
      
      refreshData();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to reset database.",
        variant: "destructive",
      });
    }
  };

  const formatCurrency = (amount: number) => {
    return `UGX ${amount.toLocaleString("en-US")}`;
  };

  // Set up realtime subscription
  useEffect(() => {
    const channel = supabase
      .channel("transactions_changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "transactions",
        },
        () => {
          refreshData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return (
    <div className="min-h-screen bg-background pb-safe">
      {/* Navbar */}
      <nav className="bg-card shadow-sm border-b border-border sticky top-0 z-50 safe-top">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6">
          <div className="flex justify-between items-center h-14 sm:h-16">
            <div className="flex items-center flex-1 min-w-0">
              <Database className="text-primary text-xl sm:text-2xl mr-2 sm:mr-3 flex-shrink-0" />
              <h1 className="text-base sm:text-xl font-bold text-foreground truncate">
                <span className="hidden sm:inline">Budget </span>
                <span className="text-primary">Tracker</span>
                <span className="hidden sm:inline text-xs bg-muted text-muted-foreground px-2 py-1 rounded ml-2">
                  Cloud Enabled
                </span>
              </h1>
            </div>
            <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
              <div className="hidden sm:block text-xs text-right text-muted-foreground">
                <p>
                  Status: <span className="text-success font-bold">Active</span>
                </p>
                <p className="hidden md:block">Currency: UGX</p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetData}
                className="text-muted-foreground hover:text-danger h-9 sm:h-10 px-2 sm:px-3"
              >
                <RotateCcw className="h-4 w-4 sm:mr-1" />
                <span className="hidden sm:inline">Reset DB</span>
              </Button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 py-4 sm:py-6 lg:py-8">
        {/* Dashboard Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 lg:gap-6 mb-4 sm:mb-6 lg:mb-8">
          <SummaryCard
            title="Total Income"
            value={formatCurrency(summary.income)}
            subtitle="Total Recorded"
            icon={TrendingUp}
            variant="income"
          />
          <SummaryCard
            title="Total Expenses"
            value={formatCurrency(summary.expenses)}
            subtitle="Total Recorded"
            icon={TrendingDown}
            variant="expense"
          />
          <SummaryCard
            title="Remaining Balance"
            value={formatCurrency(summary.balance)}
            subtitle="Net Savings"
            icon={PiggyBank}
            variant="balance"
          />
        </div>

        {/* Main Content Grid */}
        <div className="flex flex-col lg:grid lg:grid-cols-3 gap-4 sm:gap-6 lg:gap-8">
          {/* Left Column: Input Form & Recent List */}
          <div className="lg:col-span-2 flex flex-col gap-4 sm:gap-6 lg:gap-8">
            <TransactionForm onTransactionAdded={refreshData} />
            <TransactionTable
              transactions={transactions}
              onTransactionDeleted={refreshData}
              onTransactionUpdated={refreshData}
            />
          </div>

          {/* Right Column: Charts & Analysis */}
          <div className="flex flex-col gap-4 sm:gap-6 lg:gap-8">
            <ExpenseChart data={categoryBreakdown} />
            <BalanceChart income={summary.income} expenses={summary.expenses} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Index;
