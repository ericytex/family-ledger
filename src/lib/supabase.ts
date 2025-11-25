import { supabase } from "@/integrations/supabase/client";

export interface Transaction {
  id: string;
  date: string;
  description: string;
  category: string;
  amount: number;
  type: "income" | "expense";
  created_at?: string;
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
  "Other",
];

export async function getTransactions(): Promise<Transaction[]> {
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .order("date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching transactions:", error);
    throw error;
  }

  return (data || []) as Transaction[];
}

export async function addTransaction(transaction: Omit<Transaction, "id" | "created_at">) {
  const { data, error } = await supabase
    .from("transactions")
    .insert([transaction])
    .select()
    .single();

  if (error) {
    console.error("Error adding transaction:", error);
    throw error;
  }

  return data;
}

export async function updateTransaction(id: string, transaction: Omit<Transaction, "id" | "created_at">) {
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

  return data;
}

export async function deleteTransaction(id: string) {
  const { error } = await supabase
    .from("transactions")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("Error deleting transaction:", error);
    throw error;
  }
}

export async function getSummary() {
  const { data, error } = await supabase
    .from("transactions")
    .select("amount, type");

  if (error) {
    console.error("Error fetching summary:", error);
    throw error;
  }

  const income = data
    ?.filter((t) => t.type === "income")
    .reduce((sum, t) => sum + Number(t.amount), 0) || 0;

  const expenses = data
    ?.filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + Number(t.amount), 0) || 0;

  return {
    income,
    expenses,
    balance: income - expenses,
  };
}

export async function getCategoryBreakdown() {
  const { data, error } = await supabase
    .from("transactions")
    .select("category, amount")
    .eq("type", "expense");

  if (error) {
    console.error("Error fetching category breakdown:", error);
    throw error;
  }

  const breakdown = data?.reduce((acc, t) => {
    const cat = t.category;
    if (!acc[cat]) {
      acc[cat] = 0;
    }
    acc[cat] += Number(t.amount);
    return acc;
  }, {} as Record<string, number>) || {};

  return Object.entries(breakdown).map(([category, amount]) => ({
    category,
    amount,
  }));
}
