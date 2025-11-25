import { supabase } from "@/integrations/supabase/client";

export interface Transaction {
  id: string;
  date: string;
  description: string;
  category: string;
  amount: number;
  type: "income" | "expense";
  user_id?: string;
  project_id?: string | null;
  created_at?: string;
  is_shared?: boolean; // Indicates if this transaction is from a shared budget or project
  shared_from_user?: string; // User ID of the owner if shared
  can_edit?: boolean; // Indicates if the user has edit permission for this shared transaction
}

export interface AuditLog {
  id: string;
  entity_type: "transaction" | "budget" | "project";
  entity_id: string;
  user_id: string;
  action: "create" | "update" | "delete";
  field_name?: string;
  old_value?: string;
  new_value?: string;
  notes?: string;
  created_at?: string;
  user_profile?: UserProfile; // User who made the change
}

export const INCOME_CATEGORIES = [
  "Salary",
  "Business",
  "Gifts",
  "Loans (In)",
  "Other Income",
];

export const EXPENSE_CATEGORIES = [
  "Tithe & Donations",
  "Family Support",
  "Education",
  "Home Improvement",
  "Transport",
  "Loans",
  "Household",
  "Utilities",
  "Health",
  "Home Services",
  "Groceries",
  "Cleaning Supplies",
  "Food & Drinks",
  "Recreation / Fun",
  "Savings / Investments",
  "Other",
];

export async function getTransactions(): Promise<Transaction[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  // Get own transactions
  const { data: ownTransactions, error: ownError } = await supabase
    .from("transactions")
    .select("*")
    .eq("user_id", user.id)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false });

  if (ownError) {
    console.error("Error fetching own transactions:", ownError);
    throw ownError;
  }

  // Get budgets shared with this user
  const { data: sharedBudgets, error: budgetsError } = await supabase
    .from("budget_shares")
    .select(`
      budget:budgets!inner(
        id,
        category,
        period_start,
        period_end
      )
    `)
    .eq("shared_with_id", user.id);

  if (budgetsError) {
    console.error("Error fetching shared budgets:", budgetsError);
  }

  // Get shared transactions (from shared budgets and shared projects)
  const sharedTransactions = await getSharedTransactions();

  // Combine and deduplicate
  const allTransactions = [
    ...(ownTransactions || []).map((tx) => ({ ...tx, is_shared: false, can_edit: true })),
    ...sharedTransactions,
  ];

  // Remove duplicates by ID
  const uniqueTransactions = Array.from(
    new Map(allTransactions.map((tx) => [tx.id, tx])).values()
  );

  // Sort by date and created_at
  return uniqueTransactions.sort((a, b) => {
    const dateCompare = new Date(b.date).getTime() - new Date(a.date).getTime();
    if (dateCompare !== 0) return dateCompare;
    return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
  }) as Transaction[];
}

export async function getSharedTransactions(): Promise<Transaction[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const sharedTransactions: Transaction[] = [];

  // 1. Get transactions from shared budgets (legacy support)
  const { data: sharedBudgets, error: budgetsError } = await supabase
    .from("budget_shares")
    .select(`
      budget:budgets!inner(
        id,
        category,
        period_start,
        period_end
      )
    `)
    .eq("shared_with_id", user.id);

  if (budgetsError) {
    console.error("Error fetching shared budgets:", budgetsError);
  }

  if (sharedBudgets && sharedBudgets.length > 0) {
    const budgetCategories = sharedBudgets
      .map((sb: any) => sb.budget?.category)
      .filter(Boolean);
    const budgetPeriods = sharedBudgets.map((sb: any) => ({
      category: sb.budget?.category,
      start: sb.budget?.period_start,
      end: sb.budget?.period_end,
    }));

    if (budgetCategories.length > 0) {
      const { data: sharedTxs, error: sharedError } = await supabase
        .from("transactions")
        .select("*")
        .in("category", budgetCategories)
        .eq("type", "expense")
        .neq("user_id", user.id)
        .order("date", { ascending: false })
        .order("created_at", { ascending: false });

      if (sharedError) {
        console.error("Error fetching shared transactions from budgets:", sharedError);
      } else if (sharedTxs) {
        // Filter transactions to only include those within shared budget periods
        const filteredTxs = sharedTxs
          .filter((tx) => {
            return budgetPeriods.some(
              (period) =>
                period.category === tx.category &&
                tx.date >= period.start &&
                tx.date <= period.end
            );
          })
          .map((tx) => ({
            ...tx,
            is_shared: true,
            shared_from_user: tx.user_id,
            can_edit: false, // Budget-shared transactions are view-only for now
          })) as Transaction[];
        sharedTransactions.push(...filteredTxs);
      }
    }
  }

  // 2. Get transactions from shared projects (with permission info)
  const { data: projectShares, error: projectSharesError } = await supabase
    .from("project_shares")
    .select("project_id, permission")
    .eq("shared_with_id", user.id);

  if (projectSharesError) {
    console.error("Error fetching project shares:", projectSharesError);
  } else if (projectShares && projectShares.length > 0) {
    // Create a map of project_id to permission
    const projectPermissionMap = new Map(
      projectShares.map((ps) => [ps.project_id, ps.permission])
    );
    const projectIds = projectShares.map((ps) => ps.project_id);
    
    const { data: projectTxs, error: projectTxsError } = await supabase
      .from("transactions")
      .select("*")
      .in("project_id", projectIds)
      .neq("user_id", user.id)
      .order("date", { ascending: false })
      .order("created_at", { ascending: false });

    if (projectTxsError) {
      console.error("Error fetching shared transactions from projects:", projectTxsError);
    } else if (projectTxs) {
      const projectSharedTxs = projectTxs.map((tx) => {
        const permission = projectPermissionMap.get(tx.project_id);
        return {
          ...tx,
          is_shared: true,
          shared_from_user: tx.user_id,
          can_edit: permission === "edit", // Allow editing if permission is "edit"
        };
      }) as Transaction[];
      sharedTransactions.push(...projectSharedTxs);
    }
  }

  // Remove duplicates by ID
  const uniqueSharedTransactions = Array.from(
    new Map(sharedTransactions.map((tx) => [tx.id, tx])).values()
  );

  // Sort by date and created_at
  return uniqueSharedTransactions.sort((a, b) => {
    const dateCompare = new Date(b.date).getTime() - new Date(a.date).getTime();
    if (dateCompare !== 0) return dateCompare;
    return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
  }) as Transaction[];
}

export async function addTransaction(transaction: Omit<Transaction, "id" | "created_at">) {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  
  if (authError || !user) {
    console.error("Authentication error:", authError);
    throw new Error("You must be logged in to add transactions. Please sign in first.");
  }

  const { data, error } = await supabase
    .from("transactions")
    .insert([{ ...transaction, user_id: user.id }])
    .select()
    .single();

  if (error) {
    console.error("Error adding transaction:", error);
    console.error("Error details:", {
      message: error.message,
      details: error.details,
      hint: error.hint,
      code: error.code
    });
    throw error;
  }

  return data;
}

export async function updateTransaction(id: string, transaction: Omit<Transaction, "id" | "created_at" | "is_shared" | "shared_from_user" | "can_edit">) {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  
  if (authError || !user) {
    console.error("Authentication error:", authError);
    throw new Error("You must be logged in to update transactions.");
  }

  // Check if transaction exists and user has permission
  const { data: existingTx, error: fetchError } = await supabase
    .from("transactions")
    .select("id, user_id, project_id")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
    console.error("Error fetching transaction:", fetchError);
    throw new Error("Failed to verify transaction access.");
  }

  if (!existingTx) {
    throw new Error("Transaction not found.");
  }

  // Check if user owns the transaction or has edit permission via project share
  const ownsTransaction = existingTx.user_id === user.id;
  let hasEditPermission = false;

  if (!ownsTransaction && existingTx.project_id) {
    // Check if user has edit permission on the project
    const { data: projectShare } = await supabase
      .from("project_shares")
      .select("permission")
      .eq("project_id", existingTx.project_id)
      .eq("shared_with_id", user.id)
      .maybeSingle();

    hasEditPermission = projectShare?.permission === "edit";
  }

  if (!ownsTransaction && !hasEditPermission) {
    throw new Error("You don't have permission to update this transaction.");
  }

  // Get old values for audit log
  const { data: oldTx } = await supabase
    .from("transactions")
    .select("*")
    .eq("id", id)
    .single();

  const { data, error } = await supabase
    .from("transactions")
    .update(transaction)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    console.error("Error updating transaction:", error);
    throw error;
  }

  // Log changes to audit log
  if (oldTx && data) {
    const changes: string[] = [];
    const userProfile = await getCurrentUserProfile();
    const userName = userProfile?.display_name || userProfile?.handle || "Unknown user";

    if (oldTx.description !== data.description) {
      changes.push(`description from "${oldTx.description}" to "${data.description}"`);
      await createAuditLog("transaction", id, "update", "description", oldTx.description, data.description);
    }
    if (oldTx.amount !== data.amount) {
      changes.push(`amount from ${oldTx.amount} to ${data.amount}`);
      await createAuditLog("transaction", id, "update", "amount", oldTx.amount.toString(), data.amount.toString(), `${userName} changed expense to ${data.amount}`);
    }
    if (oldTx.category !== data.category) {
      changes.push(`category from "${oldTx.category}" to "${data.category}"`);
      await createAuditLog("transaction", id, "update", "category", oldTx.category, data.category);
    }
    if (oldTx.date !== data.date) {
      changes.push(`date from "${oldTx.date}" to "${data.date}"`);
      await createAuditLog("transaction", id, "update", "date", oldTx.date, data.date);
    }
    if (oldTx.type !== data.type) {
      changes.push(`type from "${oldTx.type}" to "${data.type}"`);
      await createAuditLog("transaction", id, "update", "type", oldTx.type, data.type);
    }

    // Create a summary log entry if there are changes
    if (changes.length > 0) {
      const notes = `${userName} updated transaction: ${changes.join(", ")}`;
      await createAuditLog("transaction", id, "update", null, null, null, notes);
    }
  }

  return data;
}

export async function deleteTransaction(id: string) {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  
  if (authError || !user) {
    console.error("Authentication error:", authError);
    throw new Error("You must be logged in to delete transactions. Please sign in first.");
  }

  // First verify the transaction exists and belongs to the user
  const { data: transaction, error: fetchError } = await supabase
    .from("transactions")
    .select("id, user_id")
    .eq("id", id)
    .single();

  if (fetchError) {
    console.error("Error fetching transaction:", fetchError);
    throw new Error("Transaction not found or you don't have permission to delete it.");
  }

  if (transaction.user_id !== user.id) {
    throw new Error("You can only delete your own transactions.");
  }

  // Delete directly with explicit user_id check and verify deletion
  const { data: deletedData, error } = await supabase
    .from("transactions")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id"); // Use select() to verify what was actually deleted

  if (error) {
    console.error("Error deleting transaction:", error);
    console.error("Error details:", {
      message: error.message,
      details: error.details,
      hint: error.hint,
      code: error.code
    });
    throw error;
  }

  // Verify the transaction was actually deleted
  if (!deletedData || deletedData.length === 0) {
    // Delete returned no rows - RLS likely blocked it
    console.warn(`Delete returned no rows for transaction ${id} - RLS may have blocked deletion`);
    
    // Double-check if transaction still exists
    const { data: checkData } = await supabase
      .from("transactions")
      .select("id, user_id")
      .eq("id", id)
      .maybeSingle();
    
    if (checkData) {
      console.error(`Transaction ${id} still exists after delete attempt`);
      console.error(`  - Transaction user_id: ${checkData.user_id}`);
      console.error(`  - Current user_id: ${user.id}`);
      console.error(`  - Match: ${checkData.user_id === user.id}`);
      throw new Error("Delete was blocked by RLS (user_id mismatch or policy issue). Please run the fix-transaction-delete-rls.sql script.");
    }
  }

  return { success: true };
}

export async function deleteAllTransactions() {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  
  if (authError || !user) {
    throw new Error("You must be logged in to delete transactions.");
  }

  // Delete all transactions owned by the current user
  const { error } = await supabase
    .from("transactions")
    .delete()
    .eq("user_id", user.id);

  if (error) {
    console.error("Error deleting all transactions:", error);
    throw new Error(`Failed to delete all transactions: ${error.message}`);
  }
}

export async function getSummary() {
  const transactions = await getTransactions();
  
  const income = transactions
    .filter((t) => t.type === "income" && !t.is_shared)
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const expenses = transactions
    .filter((t) => t.type === "expense" && !t.is_shared)
    .reduce((sum, t) => sum + Number(t.amount), 0);

  return {
    income,
    expenses,
    balance: income - expenses,
  };
}

export async function getCategoryBreakdown() {
  const transactions = await getTransactions();
  
  const breakdown = transactions
    .filter((t) => t.type === "expense" && !t.is_shared)
    .reduce((acc, t) => {
    const cat = t.category;
    if (!acc[cat]) {
      acc[cat] = 0;
    }
    acc[cat] += Number(t.amount);
    return acc;
    }, {} as Record<string, number>);

  return Object.entries(breakdown).map(([category, amount]) => ({
    category,
    amount,
  }));
}

// User Profile interfaces
export interface UserProfile {
  id: string;
  handle: string;
  display_name: string | null;
  created_at?: string;
  updated_at?: string;
}

// Project interfaces and functions
export interface Project {
  id: string;
  name: string;
  description?: string | null;
  owner_id: string;
  created_at?: string;
  updated_at?: string;
}

export interface ProjectShare {
  id: string;
  project_id: string;
  owner_id: string;
  shared_with_id: string;
  permission: "view" | "edit";
  created_at?: string;
  owner_profile?: UserProfile;
  shared_with_profile?: UserProfile;
}

export interface ProjectComment {
  id: string;
  project_id: string;
  project_share_id?: string | null;
  author_id: string;
  comment: string;
  comment_type: "comment" | "request";
  status: "open" | "resolved" | "closed";
  created_at?: string;
  updated_at?: string;
  resolved_at?: string | null;
  resolved_by?: string | null;
  author_profile?: UserProfile;
  resolved_by_profile?: UserProfile;
}

// Budget interfaces and functions
export interface Budget {
  id: string;
  category: string;
  amount: number;
  period_type: "monthly" | "yearly";
  period_start: string;
  period_end: string;
  alert_threshold: number;
  user_id?: string;
  project_id?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface BudgetShare {
  id: string;
  budget_id: string;
  owner_id: string;
  shared_with_id: string;
  permission: "view" | "edit";
  created_at?: string;
  owner_profile?: UserProfile;
  shared_with_profile?: UserProfile;
}

export interface BudgetStatus {
  budget: Budget;
  spent: number;
  remaining: number;
  percentage: number;
  status: "under" | "warning" | "over";
  can_edit?: boolean; // Indicates if the user has edit permission for this shared budget
}

export async function getBudgets(): Promise<Budget[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("budgets")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching budgets:", error);
    throw error;
  }

  return (data || []) as Budget[];
}

export async function getActiveBudgets(): Promise<Budget[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const today = new Date().toISOString().split("T")[0];
  const { data, error } = await supabase
    .from("budgets")
    .select("*")
    .eq("user_id", user.id)
    .lte("period_start", today)
    .gte("period_end", today)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching active budgets:", error);
    throw error;
  }

  return (data || []) as Budget[];
}

export async function addBudget(budget: Omit<Budget, "id" | "created_at" | "updated_at">) {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  
  if (authError || !user) {
    console.error("Authentication error:", authError);
    throw new Error("You must be logged in to create a budget.");
  }

  const { data, error } = await supabase
    .from("budgets")
    .insert([{ ...budget, user_id: user.id }])
    .select()
    .single();

  if (error) {
    console.error("Error adding budget:", error);
    console.error("Budget data:", budget);
    console.error("User ID:", user.id);
    // Provide more detailed error message
    const errorMessage = error.message || error.details || "Failed to create budget. Please try again.";
    throw new Error(errorMessage);
  }

  return data;
}

export async function updateBudget(id: string, budget: Partial<Omit<Budget, "id" | "created_at" | "updated_at">>) {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  
  if (authError || !user) {
    console.error("Authentication error:", authError);
    throw new Error("You must be logged in to update budgets.");
  }

  // Verify the budget exists and check ownership/permissions
  let { data: existingBudget, error: fetchError } = await supabase
    .from("budgets")
    .select("id, user_id")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
    console.error("Error fetching budget:", fetchError);
    throw new Error("Failed to verify budget access. Please try again.");
  }

  if (!existingBudget) {
    throw new Error("Budget not found.");
  }

  // Check if user owns the budget or has edit permission via share
  const ownsBudget = existingBudget.user_id === user.id;
  let hasEditPermission = false;

  if (!ownsBudget) {
    // Check if user has edit permission on the budget via budget_shares
    const { data: budgetShare } = await supabase
      .from("budget_shares")
      .select("permission")
      .eq("budget_id", id)
      .eq("shared_with_id", user.id)
      .maybeSingle();

    hasEditPermission = budgetShare?.permission === "edit";

    // Also check if budget is in a shared project with edit permission
    if (!hasEditPermission && existingBudget.user_id) {
      const { data: budgetWithProject } = await supabase
        .from("budgets")
        .select("project_id")
        .eq("id", id)
        .single();

      if (budgetWithProject?.project_id) {
        const { data: projectShare } = await supabase
          .from("project_shares")
          .select("permission")
          .eq("project_id", budgetWithProject.project_id)
          .eq("shared_with_id", user.id)
          .maybeSingle();

        hasEditPermission = projectShare?.permission === "edit";
      }
    }
  }

  if (!ownsBudget && !hasEditPermission) {
    throw new Error("You don't have permission to update this budget.");
  }

  // If not owner and has edit permission, we still need to update with the owner's user_id
  const updateCondition = ownsBudget 
    ? { id, user_id: user.id }
    : { id };

  // Get old values for audit log
  const { data: oldBudget } = await supabase
    .from("budgets")
    .select("*")
    .eq("id", id)
    .single();

  // Perform the update
  let updateQuery = supabase
    .from("budgets")
    .update(budget)
    .eq("id", id);

  if (ownsBudget) {
    updateQuery = updateQuery.eq("user_id", user.id);
  }

  const { data, error } = await updateQuery.select();

  if (error) {
    console.error("Error updating budget:", error);
    throw error;
  }

  // Check if any rows were updated
  if (!data || data.length === 0) {
    throw new Error("Failed to update budget. You may not have permission to update this budget.");
  }

  // Log changes to audit log
  if (oldBudget && data[0]) {
    const changes: string[] = [];
    const userProfile = await getCurrentUserProfile();
    const userName = userProfile?.display_name || userProfile?.handle || "Unknown user";

    if (oldBudget.amount !== data[0].amount) {
      changes.push(`amount from ${oldBudget.amount} to ${data[0].amount}`);
      await createAuditLog("budget", id, "update", "amount", oldBudget.amount.toString(), data[0].amount.toString(), `${userName} changed budget amount to ${data[0].amount}`);
    }
    if (oldBudget.category !== data[0].category) {
      changes.push(`category from "${oldBudget.category}" to "${data[0].category}"`);
      await createAuditLog("budget", id, "update", "category", oldBudget.category, data[0].category);
    }
    if (oldBudget.period_start !== data[0].period_start) {
      changes.push(`period_start from "${oldBudget.period_start}" to "${data[0].period_start}"`);
      await createAuditLog("budget", id, "update", "period_start", oldBudget.period_start, data[0].period_start);
    }
    if (oldBudget.period_end !== data[0].period_end) {
      changes.push(`period_end from "${oldBudget.period_end}" to "${data[0].period_end}"`);
      await createAuditLog("budget", id, "update", "period_end", oldBudget.period_end, data[0].period_end);
    }
    if (oldBudget.alert_threshold !== data[0].alert_threshold) {
      changes.push(`alert_threshold from ${oldBudget.alert_threshold} to ${data[0].alert_threshold}`);
      await createAuditLog("budget", id, "update", "alert_threshold", oldBudget.alert_threshold.toString(), data[0].alert_threshold.toString());
    }

    // Create a summary log entry if there are changes
    if (changes.length > 0) {
      const notes = `${userName} updated budget: ${changes.join(", ")}`;
      await createAuditLog("budget", id, "update", null, null, null, notes);
    }
  }

  return data[0];
}

export async function deleteBudget(id: string) {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    throw new Error("You must be logged in to delete budgets.");
  }

  // First verify the budget exists and belongs to the user
  const { data: budget, error: fetchError } = await supabase
    .from("budgets")
    .select("id, user_id")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (fetchError || !budget) {
    console.error("Budget not found or doesn't belong to user:", fetchError);
    throw new Error("Budget not found or you don't have permission to delete it.");
  }

  // Include user_id check to satisfy RLS policy
  const { error } = await supabase
    .from("budgets")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    console.error("Error deleting budget:", error);
    console.error("Budget ID:", id);
    console.error("User ID:", user.id);
    console.error("Error code:", error.code);
    console.error("Error details:", error.details);
    throw error;
  }
}

export async function deleteAllBudgets() {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  
  if (authError || !user) {
    throw new Error("You must be logged in to delete budgets.");
  }

  // First, get all budgets - including those with NULL user_id that might belong to this user
  // We'll check both budgets with user_id and those without (legacy budgets)
  const { data: budgetsWithUserId, error: fetchError1 } = await supabase
    .from("budgets")
    .select("id, user_id, category")
    .eq("user_id", user.id);

  // Also check for budgets with NULL user_id (legacy budgets created before user_id was required)
  const { data: budgetsWithNullUserId, error: fetchError2 } = await supabase
    .from("budgets")
    .select("id, user_id, category")
    .is("user_id", null);

  const fetchError = fetchError1 || fetchError2;
  if (fetchError) {
    console.error("Error fetching budgets to delete:", fetchError);
    throw new Error(`Failed to fetch budgets: ${fetchError.message}`);
  }

  // Combine both lists - we'll try to delete all of them
  const budgetsToDelete = [
    ...(budgetsWithUserId || []),
    ...(budgetsWithNullUserId || [])
  ];

  if (!budgetsToDelete || budgetsToDelete.length === 0) {
    // No budgets to delete
    return;
  }

  // Verify all budgets have correct user_id
  const invalidBudgets = budgetsToDelete.filter(b => !b.user_id || b.user_id !== user.id);
  if (invalidBudgets.length > 0) {
    console.warn("Some budgets have incorrect user_id:", invalidBudgets);
  }

  console.log(`Attempting to delete ${budgetsToDelete.length} budgets for user ${user.id}`);
  console.log("Budget IDs to delete:", budgetsToDelete.map(b => ({ 
    id: b.id, 
    category: b.category, 
    user_id: b.user_id,
    user_id_match: b.user_id === user.id,
    user_id_is_null: b.user_id === null
  })));
  
  // Verify we can actually see these budgets (RLS check)
  for (const budget of budgetsToDelete) {
    const { data: verify, error: verifyErr } = await supabase
      .from("budgets")
      .select("id, user_id")
      .eq("id", budget.id)
      .single();
    
    if (verifyErr || !verify) {
      console.warn(`Cannot verify budget ${budget.id} exists (RLS may be blocking):`, verifyErr);
    } else {
      console.log(`Verified budget ${budget.id} exists with user_id: ${verify.user_id}`);
    }
  }

  // First, delete all budget shares for these budgets (cascade might not work with RLS)
  const budgetIds = budgetsToDelete.map(b => b.id);
  const { error: sharesError } = await supabase
    .from("budget_shares")
    .delete()
    .in("budget_id", budgetIds)
    .eq("owner_id", user.id); // Only delete shares we own

  if (sharesError) {
    console.warn("Error deleting budget shares (may not affect budget deletion):", sharesError);
  }

  // Delete budgets one by one using the same function that works for individual deletes
  let deletedCount = 0;
  let failedCount = 0;
  const errors: string[] = [];

  for (const budget of budgetsToDelete) {
    try {
      // For budgets with NULL user_id, we cannot update or delete them due to RLS
      // The RLS policy requires user_id = auth.uid(), but NULL != auth.uid()
      // These budgets need to be fixed in the database first
      if (!budget.user_id) {
        console.error(`Budget ${budget.id} (${budget.category}) has NULL user_id - cannot delete due to RLS policy`);
        console.error("These budgets need to be fixed in the database. Run the fix-null-user-id-budgets.sql script.");
        failedCount++;
        errors.push(`Budget ${budget.category || budget.id}: Has NULL user_id - cannot delete. Please run the database fix script.`);
        continue;
      }

      // Verify user_id matches before attempting deletion
      if (budget.user_id !== user.id) {
        console.warn(`Skipping budget ${budget.id} - user_id mismatch: ${budget.user_id} vs ${user.id}`);
        failedCount++;
        errors.push(`Budget ${budget.category || budget.id}: User ID mismatch`);
        continue;
      }

      // Delete directly with explicit user_id check and verify deletion
      const { data: deletedData, error: deleteError } = await supabase
        .from("budgets")
        .delete()
        .eq("id", budget.id)
        .eq("user_id", user.id)
        .select("id"); // Use select() to get what was actually deleted

      if (deleteError) {
        console.error(`Delete error for budget ${budget.id}:`, deleteError);
        throw deleteError;
      }

      // Verify the budget was actually deleted
      // If deletedData is empty, RLS might have blocked it
      if (deletedData && deletedData.length > 0) {
        // Budget was deleted successfully
        deletedCount++;
        console.log(`Successfully deleted budget ${budget.id} (${budget.category})`);
      } else {
        // Delete returned no rows - RLS likely blocked it
        console.warn(`Delete returned no rows for budget ${budget.id} - RLS may have blocked deletion`);
        
        // Double-check if budget still exists
        const { data: checkData, error: checkError } = await supabase
          .from("budgets")
          .select("id, user_id, category")
          .eq("id", budget.id)
          .maybeSingle(); // Use maybeSingle() to avoid error if not found
        
        if (checkData) {
          console.error(`Budget ${budget.id} (${budget.category}) still exists after delete attempt`);
          console.error(`  - Budget user_id: ${checkData.user_id}`);
          console.error(`  - Current user_id: ${user.id}`);
          console.error(`  - Match: ${checkData.user_id === user.id}`);
          failedCount++;
          errors.push(`Budget ${budget.category || budget.id}: Delete was blocked by RLS (user_id mismatch or policy issue)`);
        } else if (checkError) {
          console.error(`Error checking budget ${budget.id}:`, checkError);
          // If we can't check, assume it might be deleted
          deletedCount++;
          console.log(`Budget ${budget.id} (${budget.category}) appears to be deleted (cannot verify)`);
        } else {
          // Budget doesn't exist, consider it deleted
          deletedCount++;
          console.log(`Budget ${budget.id} (${budget.category}) was deleted (verified)`);
        }
      }
    } catch (err: any) {
      console.error(`Error deleting budget ${budget.id} (${budget.category}):`, err);
      console.error("Error details:", err.code, err.message, err.details);
      failedCount++;
      errors.push(`Budget ${budget.category || budget.id}: ${err.message || err.code || 'Unknown error'}`);
    }
  }

  if (failedCount > 0) {
    console.error(`Failed to delete ${failedCount} out of ${budgetsToDelete.length} budgets`);
    console.error("Errors:", errors);
    throw new Error(`Failed to delete ${failedCount} budget(s). ${deletedCount} deleted successfully. Errors: ${errors.slice(0, 3).join('; ')}`);
  }

  // Wait a moment for database to commit changes
  await new Promise(resolve => setTimeout(resolve, 500));

  // Verify deletion by checking if any budgets remain
  const { data: remainingBudgets, error: verifyError } = await supabase
    .from("budgets")
    .select("id, user_id, category")
    .eq("user_id", user.id);

  if (verifyError) {
    console.warn("Error verifying deletion:", verifyError);
    // Don't throw here, deletion might have succeeded
  } else if (remainingBudgets && remainingBudgets.length > 0) {
    console.error(`Warning: ${remainingBudgets.length} budgets still remain after deletion attempt`);
    console.error("Remaining budgets:", remainingBudgets);
    
    // Check if remaining budgets have correct user_id
    const incorrectUserIds = remainingBudgets.filter(b => b.user_id !== user.id);
    if (incorrectUserIds.length > 0) {
      console.error("Some budgets have incorrect user_id:", incorrectUserIds);
    }
    
    // Check if these are the same budgets we tried to delete
    const remainingIds = remainingBudgets.map(b => b.id);
    const attemptedIds = budgetsToDelete.map(b => b.id);
    const stillExist = remainingIds.filter(id => attemptedIds.includes(id));
    
    if (stillExist.length > 0) {
      console.error(`These budgets were not deleted despite no error:`, stillExist);
      console.error("This suggests RLS is silently blocking deletion. Check RLS policies.");
    }
    
    throw new Error(`Failed to delete all budgets. ${remainingBudgets.length} budget(s) still remain. ${deletedCount} were deleted successfully. Check console for details.`);
  }

  console.log(`Successfully deleted ${deletedCount} budgets`);
}

export async function getBudgetStatus(budgetId: string, periodStart: string, periodEnd: string): Promise<BudgetStatus | null> {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    throw new Error("You must be logged in to get budget status.");
  }

  const budget = await supabase
    .from("budgets")
    .select("*")
    .eq("id", budgetId)
    .single();

  if (budget.error || !budget.data) {
    return null;
  }

  // Only count transactions from the current user that match the budget category and date range
  const { data: transactions, error } = await supabase
    .from("transactions")
    .select("amount")
    .eq("category", budget.data.category)
    .eq("type", "expense")
    .eq("user_id", user.id) // Only count current user's transactions
    .gte("date", periodStart)
    .lte("date", periodEnd);

  if (error) {
    console.error("Error fetching budget transactions:", error);
    throw error;
  }

  const spent = transactions?.reduce((sum, t) => sum + Number(t.amount), 0) || 0;
  const budgetAmount = Number(budget.data.amount);
  const remaining = budgetAmount - spent;
  const percentage = budgetAmount > 0 ? (spent / budgetAmount) * 100 : 0;

  let status: "under" | "warning" | "over" = "under";
  if (percentage >= 100) {
    status = "over";
  } else if (percentage >= budget.data.alert_threshold) {
    status = "warning";
  }

  return {
    budget: budget.data as Budget,
    spent,
    remaining,
    percentage,
    status,
  };
}

export async function getAllBudgetStatuses(): Promise<BudgetStatus[]> {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    throw new Error("You must be logged in to get budget statuses.");
  }

  // Fetch all active budgets in one query
  const budgets = await getActiveBudgets();
  
  if (!budgets || budgets.length === 0) {
    return [];
  }

  // Get all date ranges to fetch transactions for
  const dateRanges = budgets.map(b => ({
    start: b.period_start,
    end: b.period_end
  }));
  
  // Find the overall date range to fetch all transactions at once
  const allStartDates = dateRanges.map(r => r.start);
  const allEndDates = dateRanges.map(r => r.end);
  const minStart = allStartDates.reduce((min, date) => date < min ? date : min);
  const maxEnd = allEndDates.reduce((max, date) => date > max ? date : max);

  // Fetch all relevant transactions in ONE query instead of N queries
  const { data: allTransactions, error: transactionsError } = await supabase
    .from("transactions")
    .select("amount, category, date")
    .eq("type", "expense")
    .eq("user_id", user.id)
    .gte("date", minStart)
    .lte("date", maxEnd);

  if (transactionsError) {
    console.error("Error fetching budget transactions:", transactionsError);
    throw transactionsError;
  }

  // Calculate status for each budget using the fetched transactions
  const statuses: BudgetStatus[] = budgets.map(budget => {
    // Filter transactions for this specific budget (category and date range)
    const budgetTransactions = (allTransactions || []).filter(tx => 
      tx.category === budget.category &&
      tx.date >= budget.period_start &&
      tx.date <= budget.period_end
    );

    const spent = budgetTransactions.reduce((sum, t) => sum + Number(t.amount), 0);
    const budgetAmount = Number(budget.amount);
    const remaining = budgetAmount - spent;
    const percentage = budgetAmount > 0 ? (spent / budgetAmount) * 100 : 0;

    let status: "under" | "warning" | "over" = "under";
    if (percentage >= 100) {
      status = "over";
    } else if (percentage >= budget.alert_threshold) {
      status = "warning";
    }

    return {
      budget: budget as Budget,
      spent,
      remaining,
      percentage,
      status,
    };
  });

  return statuses;
}

export async function getSharedBudgetStatuses(): Promise<BudgetStatus[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const budgets = await getSharedBudgets();
  const statuses: BudgetStatus[] = [];

  // Get all budget shares to check permissions
  const budgetIds = budgets.map(b => b.id);
  const { data: budgetShares = [] } = await supabase
    .from("budget_shares")
    .select("budget_id, permission")
    .in("budget_id", budgetIds)
    .eq("shared_with_id", user.id);

  // Create a map of budget_id to permission
  const budgetPermissionMap = new Map(
    budgetShares.map(bs => [bs.budget_id, bs.permission])
  );

  // Also check project shares for budgets in shared projects
  const budgetsWithProjects = budgets.filter(b => b.project_id);
  if (budgetsWithProjects.length > 0) {
    const projectIds = budgetsWithProjects.map(b => b.project_id).filter(Boolean) as string[];
    const { data: projectShares = [] } = await supabase
      .from("project_shares")
      .select("project_id, permission")
      .in("project_id", projectIds)
      .eq("shared_with_id", user.id);

    const projectPermissionMap = new Map(
      projectShares.map(ps => [ps.project_id, ps.permission])
    );

    // Update permission map with project permissions (edit takes precedence)
    budgetsWithProjects.forEach(budget => {
      if (budget.project_id) {
        const projectPermission = projectPermissionMap.get(budget.project_id);
        if (projectPermission) {
          // If project has edit permission, use that (it overrides budget share permission)
          if (projectPermission === "edit") {
            budgetPermissionMap.set(budget.id, "edit");
          } else if (!budgetPermissionMap.has(budget.id)) {
            // If no budget share permission, use project permission
            budgetPermissionMap.set(budget.id, projectPermission);
          }
        }
      }
    });
  }

  for (const budget of budgets) {
    const status = await getBudgetStatus(budget.id, budget.period_start, budget.period_end);
    if (status) {
      const permission = budgetPermissionMap.get(budget.id);
      const canEdit = permission === "edit";
      
      // Debug logging
      console.log(`Budget ${budget.category} (${budget.id}): permission=${permission}, can_edit=${canEdit}`);
      
      statuses.push({
        ...status,
        can_edit: canEdit
      });
    }
  }

  return statuses;
}

// User Profile functions
export async function getCurrentUserProfile(): Promise<UserProfile | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (error) {
    console.error("Error fetching user profile:", error);
    return null;
  }

  return data as UserProfile;
}

export async function getUserProfileByHandle(handle: string): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("handle", handle)
    .single();

  if (error) {
    console.error("Error fetching user profile by handle:", error);
    return null;
  }

  return data as UserProfile;
}

export async function getAllUserProfiles(): Promise<UserProfile[]> {
  const { data, error } = await supabase
    .from("user_profiles")
    .select("id, handle, display_name")
    .order("handle", { ascending: true });

  if (error) {
    console.error("Error fetching all user profiles:", error);
    throw error;
  }

  return (data || []) as UserProfile[];
}

export async function updateUserProfile(updates: Partial<Omit<UserProfile, "id" | "created_at" | "updated_at">>) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("user_profiles")
    .update(updates)
    .eq("id", user.id)
    .select()
    .single();

  if (error) {
    console.error("Error updating user profile:", error);
    throw error;
  }

  return data;
}

// Budget Sharing functions
export async function shareBudget(budgetId: string, handle: string, permission: "view" | "edit" = "view") {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // Get the user to share with
  const sharedWithProfile = await getUserProfileByHandle(handle);
  if (!sharedWithProfile) {
    throw new Error("User not found");
  }

  if (sharedWithProfile.id === user.id) {
    throw new Error("Cannot share budget with yourself");
  }

  // Verify user owns the budget
  const { data: budget } = await supabase
    .from("budgets")
    .select("user_id")
    .eq("id", budgetId)
    .single();

  if (!budget || budget.user_id !== user.id) {
    throw new Error("You don't own this budget");
  }

  const { data, error } = await supabase
    .from("budget_shares")
    .insert([{
      budget_id: budgetId,
      owner_id: user.id,
      shared_with_id: sharedWithProfile.id,
      permission,
    }])
    .select()
    .single();

  if (error) {
    console.error("Error sharing budget:", error);
    throw error;
  }

  return data;
}

export async function getBudgetShares(budgetId: string): Promise<BudgetShare[]> {
  // Fetch budget shares
  const { data: shares, error: sharesError } = await supabase
    .from("budget_shares")
    .select("*")
    .eq("budget_id", budgetId);

  if (sharesError) {
    console.error("Error fetching budget shares:", sharesError);
    throw sharesError;
  }

  if (!shares || shares.length === 0) {
    return [];
  }

  // Fetch user profiles for owner and shared_with users
  const ownerIds = [...new Set(shares.map(s => s.owner_id))];
  const sharedWithIds = [...new Set(shares.map(s => s.shared_with_id))];
  const allUserIds = [...new Set([...ownerIds, ...sharedWithIds])];

  const { data: profiles, error: profilesError } = await supabase
    .from("user_profiles")
    .select("id, handle, display_name")
    .in("id", allUserIds);

  if (profilesError) {
    console.error("Error fetching user profiles:", profilesError);
    // Continue without profiles rather than failing completely
  }

  // Map profiles by id for quick lookup
  const profilesMap = new Map((profiles || []).map(p => [p.id, p]));

  // Combine shares with profiles
  return shares.map(share => ({
    ...share,
    owner_profile: profilesMap.get(share.owner_id),
    shared_with_profile: profilesMap.get(share.shared_with_id),
  })) as BudgetShare[];
}

export async function removeBudgetShare(shareId: string) {
  const { error } = await supabase
    .from("budget_shares")
    .delete()
    .eq("id", shareId);

  if (error) {
    console.error("Error removing budget share:", error);
    throw error;
  }
}

export async function getSharedBudgets(): Promise<Budget[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  // Get budgets that are directly shared with this user via budget_shares
  const { data: directShares, error: sharesError } = await supabase
    .from("budget_shares")
    .select("budget_id")
    .eq("shared_with_id", user.id);

  if (sharesError) {
    console.error("Error fetching budget shares:", sharesError);
    throw sharesError;
  }

  // Get projects that are shared with this user
  const { data: projectShares, error: projectSharesError } = await supabase
    .from("project_shares")
    .select("project_id")
    .eq("shared_with_id", user.id);

  if (projectSharesError) {
    console.error("Error fetching project shares:", projectSharesError);
    throw projectSharesError;
  }

  // Collect all budget IDs from direct shares
  const directBudgetIds = directShares?.map((s) => s.budget_id) || [];
  
  // Collect project IDs from shared projects
  const sharedProjectIds = projectShares?.map((ps) => ps.project_id) || [];

  // If no shares at all, return empty
  if (directBudgetIds.length === 0 && sharedProjectIds.length === 0) {
    return [];
  }

  // Fetch budgets from direct shares
  let directBudgets: Budget[] = [];
  if (directBudgetIds.length > 0) {
    const { data: directData, error: directError } = await supabase
      .from("budgets")
      .select("*")
      .in("id", directBudgetIds);

    if (directError) {
      console.error("Error fetching direct shared budgets:", directError);
      throw directError;
    }
    directBudgets = (directData || []) as Budget[];
  }

  // Fetch budgets from shared projects
  let projectBudgets: Budget[] = [];
  if (sharedProjectIds.length > 0) {
    const { data: projectData, error: projectError } = await supabase
      .from("budgets")
      .select("*")
      .in("project_id", sharedProjectIds);

    if (projectError) {
      console.error("Error fetching project shared budgets:", projectError);
      throw projectError;
    }
    projectBudgets = (projectData || []) as Budget[];
  }

  // Combine and deduplicate by budget ID
  const allBudgets = [...directBudgets, ...projectBudgets];
  const uniqueBudgets = Array.from(
    new Map(allBudgets.map(budget => [budget.id, budget])).values()
  );

  // Sort by created_at descending
  uniqueBudgets.sort((a, b) => {
    const dateA = new Date(a.created_at || 0).getTime();
    const dateB = new Date(b.created_at || 0).getTime();
    return dateB - dateA;
  });

  return uniqueBudgets;
}

// Project functions
export async function getProjects(): Promise<Project[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  // Get own projects
  const { data: ownProjects, error: ownError } = await supabase
    .from("projects")
    .select("*")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false });

  if (ownError) {
    console.error("Error fetching own projects:", ownError);
  }

  // Get shared projects
  const { data: shares, error: sharesError } = await supabase
    .from("project_shares")
    .select("project_id")
    .eq("shared_with_id", user.id);

  if (sharesError) {
    console.error("Error fetching project shares:", sharesError);
  }

  let sharedProjects: Project[] = [];
  if (shares && shares.length > 0) {
    const projectIds = shares.map((s) => s.project_id);
    const { data, error } = await supabase
      .from("projects")
      .select("*")
      .in("id", projectIds)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching shared projects:", error);
    } else if (data) {
      sharedProjects = data as Project[];
    }
  }

  // Combine and deduplicate
  const allProjects = [...(ownProjects || []), ...sharedProjects];
  const uniqueProjects = Array.from(
    new Map(allProjects.map((p) => [p.id, p])).values()
  );

  return uniqueProjects;
}

export async function getOwnProjects(): Promise<Project[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching own projects:", error);
    throw error;
  }

  return (data || []) as Project[];
}

export async function getSharedProjects(): Promise<Project[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: shares, error: sharesError } = await supabase
    .from("project_shares")
    .select("project_id")
    .eq("shared_with_id", user.id);

  if (sharesError) {
    console.error("Error fetching project shares:", sharesError);
    return [];
  }

  if (!shares || shares.length === 0) return [];

  const projectIds = shares.map((s) => s.project_id);
  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .in("id", projectIds)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching shared projects:", error);
    throw error;
  }

  return (data || []) as Project[];
}

export async function addProject(project: Omit<Project, "id" | "created_at" | "updated_at">) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("projects")
    .insert([{ ...project, owner_id: user.id }])
    .select()
    .single();

  if (error) {
    console.error("Error adding project:", error);
    throw error;
  }

  return data;
}

export async function updateProject(id: string, project: Partial<Omit<Project, "id" | "created_at" | "updated_at" | "owner_id">>) {
  const { data, error } = await supabase
    .from("projects")
    .update(project)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    console.error("Error updating project:", error);
    throw error;
  }

  return data;
}

export async function deleteProject(id: string) {
  const { error } = await supabase
    .from("projects")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("Error deleting project:", error);
    throw error;
  }
}

export async function shareProject(projectId: string, handle: string, permission: "view" | "edit" = "view") {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    console.error("Authentication error in shareProject:", authError);
    throw new Error("Not authenticated. Please sign in first.");
  }

  console.log("Sharing project:", { projectId, handle, permission, currentUserId: user.id });

  // Get the user to share with
  const sharedWithProfile = await getUserProfileByHandle(handle);
  if (!sharedWithProfile) {
    console.error("User profile not found for handle:", handle);
    throw new Error(`User with handle "@${handle}" not found. Please check the handle and try again.`);
  }

  console.log("Found user profile:", { 
    id: sharedWithProfile.id, 
    handle: sharedWithProfile.handle, 
    displayName: sharedWithProfile.display_name 
  });

  if (sharedWithProfile.id === user.id) {
    throw new Error("Cannot share project with yourself");
  }

  // Verify user owns the project
  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("owner_id, name")
    .eq("id", projectId)
    .single();

  if (projectError) {
    console.error("Error fetching project:", projectError);
    throw new Error(`Failed to verify project ownership: ${projectError.message}`);
  }

  if (!project || project.owner_id !== user.id) {
    console.error("Project ownership mismatch:", { 
      projectOwnerId: project?.owner_id, 
      currentUserId: user.id 
    });
    throw new Error("You don't own this project");
  }

  console.log("Project verified:", { projectId, projectName: project.name });

  // Check if share already exists
  const { data: existingShare } = await supabase
    .from("project_shares")
    .select("id")
    .eq("project_id", projectId)
    .eq("shared_with_id", sharedWithProfile.id)
    .maybeSingle();

  if (existingShare) {
    console.log("Share already exists, updating permission");
    const { data, error } = await supabase
      .from("project_shares")
      .update({ permission })
      .eq("id", existingShare.id)
      .select()
      .single();

    if (error) {
      console.error("Error updating project share:", error);
      throw error;
    }
    console.log("Share updated successfully:", data);
    return data;
  }

  // Create new share
  const { data, error } = await supabase
    .from("project_shares")
    .insert([{
      project_id: projectId,
      owner_id: user.id,
      shared_with_id: sharedWithProfile.id,
      permission,
    }])
    .select()
    .single();

  if (error) {
    console.error("Error creating project share:", error);
    console.error("Error details:", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint
    });
    throw new Error(`Failed to share project: ${error.message || 'Unknown error'}`);
  }

  console.log("Project shared successfully:", data);
  return data;
}

export async function getProjectShares(projectId: string): Promise<ProjectShare[]> {
  // Fetch project shares
  const { data: shares, error: sharesError } = await supabase
    .from("project_shares")
    .select("*")
    .eq("project_id", projectId);

  if (sharesError) {
    console.error("Error fetching project shares:", sharesError);
    throw sharesError;
  }

  if (!shares || shares.length === 0) {
    return [];
  }

  // Fetch user profiles for owner and shared_with users
  const ownerIds = [...new Set(shares.map(s => s.owner_id))];
  const sharedWithIds = [...new Set(shares.map(s => s.shared_with_id))];
  const allUserIds = [...new Set([...ownerIds, ...sharedWithIds])];

  const { data: profiles, error: profilesError } = await supabase
    .from("user_profiles")
    .select("id, handle, display_name")
    .in("id", allUserIds);

  if (profilesError) {
    console.error("Error fetching user profiles:", profilesError);
    // Continue without profiles rather than failing completely
  }

  // Map profiles by id for quick lookup
  const profilesMap = new Map((profiles || []).map(p => [p.id, p]));

  // Combine shares with profiles
  return shares.map(share => ({
    ...share,
    owner_profile: profilesMap.get(share.owner_id),
    shared_with_profile: profilesMap.get(share.shared_with_id),
  })) as ProjectShare[];
}

export async function removeProjectShare(shareId: string) {
  const { error } = await supabase
    .from("project_shares")
    .delete()
    .eq("id", shareId);

  if (error) {
    console.error("Error removing project share:", error);
    throw error;
  }
}

// =====================================================
// Project Comments Functions
// =====================================================

export async function addProjectComment(
  projectId: string,
  comment: string,
  commentType: "comment" | "request" = "comment",
  projectShareId?: string | null
): Promise<ProjectComment> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  
  if (authError || !user) {
    throw new Error("You must be logged in to add comments.");
  }

  const { data, error } = await supabase
    .from("project_comments")
    .insert([{
      project_id: projectId,
      project_share_id: projectShareId || null,
      author_id: user.id,
      comment: comment.trim(),
      comment_type: commentType,
      status: "open",
    }])
    .select()
    .single();

  if (error) {
    console.error("Error adding project comment:", error);
    throw error;
  }

  return data as ProjectComment;
}

export async function getProjectComments(projectId: string): Promise<ProjectComment[]> {
  const { data: comments, error: commentsError } = await supabase
    .from("project_comments")
    .select("*")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (commentsError) {
    console.error("Error fetching project comments:", commentsError);
    throw commentsError;
  }

  if (!comments || comments.length === 0) {
    return [];
  }

  // Fetch user profiles for authors and resolvers
  const authorIds = [...new Set(comments.map(c => c.author_id))];
  const resolverIds = comments
    .map(c => c.resolved_by)
    .filter((id): id is string => id !== null && id !== undefined);
  const allUserIds = [...new Set([...authorIds, ...resolverIds])];

  if (allUserIds.length > 0) {
    const { data: profiles, error: profilesError } = await supabase
      .from("user_profiles")
      .select("id, handle, display_name")
      .in("id", allUserIds);

    if (profilesError) {
      console.error("Error fetching user profiles:", profilesError);
    } else {
      const profilesMap = new Map((profiles || []).map(p => [p.id, p]));
      return comments.map(comment => ({
        ...comment,
        author_profile: profilesMap.get(comment.author_id),
        resolved_by_profile: comment.resolved_by ? profilesMap.get(comment.resolved_by) : undefined,
      })) as ProjectComment[];
    }
  }

  return comments as ProjectComment[];
}

export async function updateProjectComment(
  commentId: string,
  updates: {
    comment?: string;
    status?: "open" | "resolved" | "closed";
  }
): Promise<ProjectComment> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  
  if (authError || !user) {
    throw new Error("You must be logged in to update comments.");
  }

  const updateData: any = {};
  if (updates.comment !== undefined) {
    updateData.comment = updates.comment.trim();
  }
  if (updates.status !== undefined) {
    updateData.status = updates.status;
    if (updates.status === "resolved") {
      updateData.resolved_at = new Date().toISOString();
      updateData.resolved_by = user.id;
    } else if (updates.status === "open") {
      updateData.resolved_at = null;
      updateData.resolved_by = null;
    }
  }

  const { data, error } = await supabase
    .from("project_comments")
    .update(updateData)
    .eq("id", commentId)
    .select()
    .single();

  if (error) {
    console.error("Error updating project comment:", error);
    throw error;
  }

  return data as ProjectComment;
}

export async function deleteProjectComment(commentId: string): Promise<void> {
  const { error } = await supabase
    .from("project_comments")
    .delete()
    .eq("id", commentId);

  if (error) {
    console.error("Error deleting project comment:", error);
    throw error;
  }
}

export async function getProjectBudgets(projectId: string): Promise<Budget[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("budgets")
    .select("*")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching project budgets:", error);
    throw error;
  }

  return (data || []) as Budget[];
}

export async function getProjectTransactions(projectId: string): Promise<Transaction[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .eq("project_id", projectId)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching project transactions:", error);
    throw error;
  }

  return (data || []) as Transaction[];
}

// Audit Log functions
export async function createAuditLog(
  entityType: "transaction" | "budget" | "project",
  entityId: string,
  action: "create" | "update" | "delete",
  fieldName?: string | null,
  oldValue?: string | null,
  newValue?: string | null,
  notes?: string | null
): Promise<void> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Call the database function
    const { error } = await supabase.rpc("create_audit_log", {
      p_entity_type: entityType,
      p_entity_id: entityId,
      p_action: action,
      p_field_name: fieldName || null,
      p_old_value: oldValue || null,
      p_new_value: newValue || null,
      p_notes: notes || null,
    });

    if (error) {
      console.error("Error creating audit log:", error);
      // Don't throw - audit logging should not break the main operation
    }
  } catch (error) {
    console.error("Error in createAuditLog:", error);
    // Don't throw - audit logging should not break the main operation
  }
}

export async function getAuditLogs(
  entityType: "transaction" | "budget" | "project",
  entityId: string
): Promise<AuditLog[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("audit_logs")
    .select(`
      *,
      user_profile:user_profiles!audit_logs_user_id_fkey(id, handle, display_name)
    `)
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching audit logs:", error);
    return [];
  }

  // Manually fetch user profiles if the join didn't work
  const logs = (data || []) as any[];
  const userIds = [...new Set(logs.map(log => log.user_id))];
  
  if (userIds.length > 0) {
    const { data: profiles } = await supabase
      .from("user_profiles")
      .select("id, handle, display_name")
      .in("id", userIds);

    const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);

    return logs.map(log => ({
      ...log,
      user_profile: log.user_profile || profileMap.get(log.user_id),
    })) as AuditLog[];
  }

  return logs as AuditLog[];
}
