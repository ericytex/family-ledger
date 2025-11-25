import { Transaction, Budget } from "./supabase";

const STORAGE_KEYS = {
  TRANSACTIONS: "offline_transactions",
  BUDGETS: "offline_budgets",
  PENDING_SYNC: "pending_sync",
} as const;

export interface PendingSync {
  type: "transaction" | "budget";
  action: "create" | "update" | "delete";
  data: any;
  timestamp: number;
}

export function saveToLocalStorage(key: string, data: any) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (error) {
    console.error("Failed to save to localStorage:", error);
  }
}

export function loadFromLocalStorage<T>(key: string): T | null {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : null;
  } catch (error) {
    console.error("Failed to load from localStorage:", error);
    return null;
  }
}

export function saveTransactionsOffline(transactions: Transaction[]) {
  saveToLocalStorage(STORAGE_KEYS.TRANSACTIONS, transactions);
}

export function loadTransactionsOffline(): Transaction[] {
  return loadFromLocalStorage<Transaction[]>(STORAGE_KEYS.TRANSACTIONS) || [];
}

export function saveBudgetsOffline(budgets: Budget[]) {
  saveToLocalStorage(STORAGE_KEYS.BUDGETS, budgets);
}

export function loadBudgetsOffline(): Budget[] {
  return loadFromLocalStorage<Budget[]>(STORAGE_KEYS.BUDGETS) || [];
}

export function addPendingSync(sync: PendingSync) {
  const pending = loadPendingSyncs();
  pending.push(sync);
  saveToLocalStorage(STORAGE_KEYS.PENDING_SYNC, pending);
}

export function loadPendingSyncs(): PendingSync[] {
  return loadFromLocalStorage<PendingSync[]>(STORAGE_KEYS.PENDING_SYNC) || [];
}

export function clearPendingSyncs() {
  localStorage.removeItem(STORAGE_KEYS.PENDING_SYNC);
}

export function isOnline(): boolean {
  return navigator.onLine;
}

export function setupOfflineListener(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

