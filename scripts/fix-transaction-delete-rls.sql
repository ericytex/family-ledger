-- =====================================================
-- Fix Transaction DELETE RLS Policy
-- This script fixes the RLS policy that's blocking transaction deletion
-- =====================================================

-- First, check ALL policies on transactions table (not just DELETE)
SELECT 
    policyname,
    permissive,
    cmd,
    roles,
    qual as using_expression,
    with_check
FROM pg_policies
WHERE schemaname = 'public' 
AND tablename = 'transactions'
ORDER BY cmd, policyname;

-- Check if there are any conflicting policies (e.g., ALL operations that might override DELETE)
SELECT 
    'Conflicting policies check' as check_type,
    policyname,
    cmd
FROM pg_policies
WHERE schemaname = 'public' 
AND tablename = 'transactions'
AND cmd = 'ALL';

-- Drop ALL existing policies on transactions to start completely fresh
DROP POLICY IF EXISTS "Users can delete their own transactions" ON public.transactions;
DROP POLICY IF EXISTS "Users can view their own transactions" ON public.transactions;
DROP POLICY IF EXISTS "Users can insert their own transactions" ON public.transactions;
DROP POLICY IF EXISTS "Users can update their own transactions" ON public.transactions;
DROP POLICY IF EXISTS "Users can view transactions from shared budgets" ON public.transactions;
DROP POLICY IF EXISTS "Authenticated users can manage transactions" ON public.transactions;
DROP POLICY IF EXISTS "Allow anonymous access to transactions" ON public.transactions;
DROP POLICY IF EXISTS "Allow all operations on transactions" ON public.transactions;

-- Recreate all policies cleanly
-- 1. SELECT policy (view own transactions)
CREATE POLICY "Users can view their own transactions"
ON public.transactions
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- 2. SELECT policy (view shared transactions)
CREATE POLICY "Users can view transactions from shared budgets"
ON public.transactions
FOR SELECT
TO authenticated
USING (
    transactions.type = 'expense' AND
    EXISTS (
        SELECT 1 FROM public.budget_shares bs
        INNER JOIN public.budgets b ON bs.budget_id = b.id
        WHERE bs.shared_with_id = auth.uid()
        AND b.category = transactions.category
        AND transactions.date >= b.period_start
        AND transactions.date <= b.period_end
        AND transactions.type = 'expense'
    )
);

-- 3. INSERT policy
CREATE POLICY "Users can insert their own transactions"
ON public.transactions
FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

-- 4. UPDATE policy
CREATE POLICY "Users can update their own transactions"
ON public.transactions
FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- 5. DELETE policy (the critical one)
CREATE POLICY "Users can delete their own transactions"
ON public.transactions
FOR DELETE
TO authenticated
USING (user_id = auth.uid());

-- 6. Anonymous access (for backward compatibility)
CREATE POLICY "Allow anonymous access to transactions"
ON public.transactions
FOR ALL
TO anon
USING (true)
WITH CHECK (true);

-- Verify all policies were created correctly
SELECT 
    '=== ALL POLICIES ON TRANSACTIONS ===' as section,
    policyname,
    cmd,
    roles,
    qual as using_expression
FROM pg_policies
WHERE schemaname = 'public' 
AND tablename = 'transactions'
ORDER BY cmd, policyname;

-- Test: Check if we can see transactions for deletion (this should work)
SELECT 
    '=== TRANSACTIONS YOU CAN DELETE ===' as section,
    id,
    description,
    category,
    amount,
    user_id,
    auth.uid() as current_user_id,
    CASE 
        WHEN user_id = auth.uid() THEN '✅ Can delete (user_id matches)'
        WHEN user_id IS NULL THEN '❌ Cannot delete (NULL user_id)'
        ELSE '❌ Cannot delete (user_id mismatch)'
    END as deletion_status
FROM public.transactions
WHERE user_id = auth.uid()
LIMIT 10;

