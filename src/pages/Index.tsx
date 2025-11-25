import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Database, TrendingUp, TrendingDown, PiggyBank, RotateCcw, Download, FileText, LogOut, Menu, Trash2 } from "lucide-react";
import { LoadingOverlay } from "@/components/LoadingSpinner";
import { SummaryCard } from "@/components/SummaryCard";
import { TransactionForm } from "@/components/TransactionForm";
import { TransactionTable } from "@/components/TransactionTable";
import { ExpenseChart } from "@/components/ExpenseChart";
import { BalanceChart } from "@/components/BalanceChart";
import { BudgetForm } from "@/components/BudgetForm";
import { BudgetList } from "@/components/BudgetList";
import { SpendingRecommendations } from "@/components/SpendingRecommendations";
import { Onboarding } from "@/components/Onboarding";
import { BudgetSharing } from "@/components/BudgetSharing";
import { SharedBudgets } from "@/components/SharedBudgets";
import { ProjectForm } from "@/components/ProjectForm";
import { ProjectList } from "@/components/ProjectList";
import { ProjectSharing } from "@/components/ProjectSharing";
import { BulkImport } from "@/components/BulkImport";
import { BulkBudgetImport } from "@/components/BulkBudgetImport";
import { AppSidebar } from "@/components/AppSidebar";
import { Project } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getTransactions, getSharedTransactions, getSummary, getCategoryBreakdown, Budget, deleteAllTransactions } from "@/lib/supabase";
import { exportToCSV, exportToPDF } from "@/lib/export";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const Index = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [activeTab, setActiveTab] = useState("home");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  // Load selected project from localStorage on mount
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("selectedProjectId");
      return saved ? saved : null;
    }
    return null;
  });

  // Save selected project to localStorage whenever it changes
  useEffect(() => {
    if (typeof window !== "undefined") {
      if (selectedProjectId) {
        localStorage.setItem("selectedProjectId", selectedProjectId);
      } else {
        localStorage.removeItem("selectedProjectId");
      }
    }
  }, [selectedProjectId]);

  const { data: transactions = [], isLoading: transactionsLoading } = useQuery({
    queryKey: ["transactions"],
    queryFn: getTransactions,
  });

  const { data: sharedTransactions = [], isLoading: sharedTransactionsLoading } = useQuery({
    queryKey: ["sharedTransactions"],
    queryFn: getSharedTransactions,
  });

  const { data: summary = { income: 0, expenses: 0, balance: 0 }, isLoading: summaryLoading } = useQuery({
    queryKey: ["summary"],
    queryFn: getSummary,
  });

  const { data: categoryBreakdown = [], isLoading: categoryLoading } = useQuery({
    queryKey: ["categoryBreakdown"],
    queryFn: getCategoryBreakdown,
  });

  // Only show loader on initial load, not for background refetches
  const isInitialLoading = transactionsLoading || summaryLoading || categoryLoading;

  const refreshData = () => {
    queryClient.invalidateQueries({ queryKey: ["transactions"] });
    queryClient.invalidateQueries({ queryKey: ["summary"] });
    queryClient.invalidateQueries({ queryKey: ["categoryBreakdown"] });
    queryClient.invalidateQueries({ queryKey: ["budgets"] });
    queryClient.invalidateQueries({ queryKey: ["budgetStatuses"] });
    queryClient.invalidateQueries({ queryKey: ["projects"] });
    queryClient.invalidateQueries({ queryKey: ["ownProjects"] });
    queryClient.invalidateQueries({ queryKey: ["sharedProjects"] });
  };

  const [isClearingTransactions, setIsClearingTransactions] = useState(false);

  const handleClearTransactions = async () => {
    if (!confirm(`Are you sure you want to delete all ${transactions.length} transaction(s)? This action cannot be undone.`)) {
      return;
    }

    setIsClearingTransactions(true);
    try {
      await deleteAllTransactions();
      
      toast({
        title: "Transactions cleared",
        description: "All your transactions have been deleted successfully.",
      });
      
      refreshData();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to clear transactions.",
        variant: "destructive",
      });
    } finally {
      setIsClearingTransactions(false);
    }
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

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      toast({
        title: "Logged out",
        description: "You have been logged out successfully.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to log out.",
        variant: "destructive",
      });
    }
  };

  const formatCurrency = (amount: number) => {
    return `UGX ${amount.toLocaleString("en-US")}`;
  };

  // Set up realtime subscription
  useEffect(() => {
    const channel1 = supabase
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

    const channel2 = supabase
      .channel("budgets_changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "budgets",
        },
        () => {
          refreshData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel1);
      supabase.removeChannel(channel2);
    };
  }, []);

  return (
    <div className="min-h-screen bg-background pb-safe flex">
      <LoadingOverlay isLoading={isInitialLoading} text="Loading data..." />
      <Onboarding />
      {/* Sidebar */}
      <AppSidebar 
        activeTab={activeTab} 
        onTabChange={setActiveTab}
        mobileOpen={mobileMenuOpen}
        setMobileOpen={setMobileMenuOpen}
      />
      
      {/* Main Content */}
      <div className="flex-1 lg:ml-64 w-full">
        {/* Navbar */}
        <nav className="bg-card shadow-sm border-b border-border sticky top-0 z-50 safe-top">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6">
          <div className="flex justify-between items-center h-14 sm:h-16">
            <div className="flex items-center flex-1 min-w-0 gap-2">
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                onClick={() => setMobileMenuOpen(true)}
              >
                <Menu className="h-5 w-5" />
              </Button>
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
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground hover:text-primary h-9 sm:h-10 px-2 sm:px-3"
                  >
                    <Download className="h-4 w-4 sm:mr-1" />
                    <span className="hidden sm:inline">Export</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={async () => {
                      try {
                        await exportToCSV();
                        toast({
                          title: "Export successful",
                          description: "Data exported to CSV file.",
                        });
                      } catch (error) {
                        toast({
                          title: "Export failed",
                          description: "Failed to export data.",
                          variant: "destructive",
                        });
                      }
                    }}
                  >
                    <FileText className="mr-2 h-4 w-4" />
                    Export as CSV
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={async () => {
                      try {
                        await exportToPDF();
                        toast({
                          title: "Export successful",
                          description: "Opening PDF preview...",
                        });
                      } catch (error) {
                        toast({
                          title: "Export failed",
                          description: "Failed to export data.",
                          variant: "destructive",
                        });
                      }
                    }}
                  >
                    <FileText className="mr-2 h-4 w-4" />
                    Export as PDF
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClearTransactions}
                disabled={isClearingTransactions || transactions.length === 0}
                className="text-muted-foreground hover:text-danger h-9 sm:h-10 px-2 sm:px-3"
              >
                {isClearingTransactions ? (
                  <>
                    <RotateCcw className="h-4 w-4 sm:mr-1 animate-spin" />
                    <span className="hidden sm:inline">Clearing...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="h-4 w-4 sm:mr-1" />
                    <span className="hidden sm:inline">Clear Transactions</span>
                  </>
                )}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetData}
                className="text-muted-foreground hover:text-danger h-9 sm:h-10 px-2 sm:px-3"
              >
                <RotateCcw className="h-4 w-4 sm:mr-1" />
                <span className="hidden sm:inline">Reset DB</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                className="text-muted-foreground hover:text-foreground h-9 sm:h-10 px-2 sm:px-3"
              >
                <LogOut className="h-4 w-4 sm:mr-1" />
                <span className="hidden sm:inline">Logout</span>
              </Button>
            </div>
          </div>
        </div>
      </nav>

            <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 py-4 sm:py-6 lg:py-8">
              {/* Main Section */}
              {activeTab === "home" && (
          <div className="w-full space-y-3">
            {/* Dashboard Summary Cards - Compact */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <SummaryCard
                title="Total Income"
                value={formatCurrency(summary.income)}
                subtitle="All Sources"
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

            {/* Dashboard Content Grid - Side by Side Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {/* Left: Expense Chart */}
              <div>
                <ExpenseChart data={categoryBreakdown} />
              </div>

              {/* Right: Balance Chart and Recommendations */}
              <div className="flex flex-col gap-3">
                <BalanceChart income={summary.income} expenses={summary.expenses} />
                <SpendingRecommendations
                  transactions={transactions}
                  categoryBreakdown={categoryBreakdown}
                  totalIncome={summary.income}
                  totalExpenses={summary.expenses}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === "transactions" && (
          <div className="w-full mb-4 sm:mb-6 lg:mb-8">
            {/* Transaction View Tabs */}
            <Tabs defaultValue="my-transactions" className="w-full">
              <TabsList className="grid w-full grid-cols-2 h-11 sm:h-12 bg-muted/50 mb-4 sm:mb-6">
                <TabsTrigger value="my-transactions" className="text-sm sm:text-base font-medium">My Transactions</TabsTrigger>
                <TabsTrigger value="shared" className="text-sm sm:text-base font-medium">Shared With Me</TabsTrigger>
              </TabsList>

              <TabsContent value="my-transactions" className="mt-0">
                {/* Main Content Grid */}
                <div className="flex flex-col lg:grid lg:grid-cols-3 gap-4 sm:gap-6 lg:gap-8">
                  {/* Left Column: Input Form & Recent List */}
                  <div className="lg:col-span-2 flex flex-col gap-4 sm:gap-6 lg:gap-8">
                    <TransactionForm 
                      onTransactionAdded={refreshData} 
                      selectedProjectId={selectedProjectId}
                      onProjectChange={setSelectedProjectId}
                    />
                    <BulkImport 
                      selectedProjectId={selectedProjectId}
                      onImportComplete={refreshData}
                    />
                    <TransactionTable
                      transactions={transactions.filter(tx => !tx.is_shared)}
                      onTransactionDeleted={refreshData}
                      onTransactionUpdated={refreshData}
                    />
                  </div>

                  {/* Right Column: Charts & Analysis */}
                  <div className="flex flex-col gap-4 sm:gap-6 lg:gap-8">
                    <ExpenseChart data={categoryBreakdown} />
                    <BalanceChart income={summary.income} expenses={summary.expenses} />
                    <SpendingRecommendations
                      transactions={transactions.filter(tx => !tx.is_shared)}
                      categoryBreakdown={categoryBreakdown}
                      totalIncome={summary.income}
                      totalExpenses={summary.expenses}
                    />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="shared" className="mt-0">
                <TransactionTable
                  transactions={sharedTransactions}
                  onTransactionDeleted={refreshData}
                  onTransactionUpdated={refreshData}
                />
              </TabsContent>
            </Tabs>
          </div>
        )}

        {activeTab === "budgets" && (
          <div className="w-full mb-4 sm:mb-6 lg:mb-8">
            {/* Budget View Tabs - Prominent at top of content */}
            <Tabs defaultValue="my-budgets" className="w-full">
              <TabsList className="grid w-full grid-cols-2 h-11 sm:h-12 bg-muted/50 mb-4 sm:mb-6">
                <TabsTrigger value="my-budgets" className="text-sm sm:text-base font-medium">My Budgets</TabsTrigger>
                <TabsTrigger value="shared" className="text-sm sm:text-base font-medium">Shared With Me</TabsTrigger>
              </TabsList>
              <TabsContent value="my-budgets" className="mt-0">
                {/* Move import and form to top - side by side */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 lg:gap-8 mb-4 sm:mb-6">
                  <BulkBudgetImport
                    selectedProjectId={selectedProjectId}
                    onImportComplete={refreshData}
                  />
                  <BudgetForm
                    onBudgetAdded={refreshData}
                    editingBudget={editingBudget}
                    onCancel={() => setEditingBudget(null)}
                    selectedProjectId={selectedProjectId}
                    onProjectChange={setSelectedProjectId}
                  />
                </div>
                {editingBudget && (
                  <div className="mb-4 sm:mb-6">
                    <BudgetSharing
                      budget={editingBudget}
                      onShareAdded={refreshData}
                    />
                  </div>
                )}
                {/* Table gets full width below */}
                <BudgetList
                  onBudgetDeleted={refreshData}
                  onEditBudget={(budget) => setEditingBudget(budget)}
                />
              </TabsContent>
              <TabsContent value="shared" className="mt-0">
                <SharedBudgets onEditBudget={(budget) => setEditingBudget(budget)} />
              </TabsContent>
            </Tabs>
          </div>
        )}

        {activeTab === "projects" && (
          <div className="w-full mb-4 sm:mb-6 lg:mb-8 mt-4 sm:mt-6">
            <div className="flex flex-col gap-4 sm:gap-6 lg:gap-8">
              <ProjectList
                onProjectDeleted={refreshData}
                onEditProject={(project) => setEditingProject(project)}
                selectedProjectId={selectedProjectId}
                onSelectProject={setSelectedProjectId}
              />
              <div className="flex flex-col lg:grid lg:grid-cols-2 gap-4 sm:gap-6 lg:gap-8">
                <ProjectForm
                  onProjectAdded={refreshData}
                  editingProject={editingProject}
                  onCancel={() => setEditingProject(null)}
                />
                {editingProject && (
                  <ProjectSharing
                    project={editingProject}
                    onShareAdded={refreshData}
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </div>
      </div>
    </div>
  );
};

export default Index;
