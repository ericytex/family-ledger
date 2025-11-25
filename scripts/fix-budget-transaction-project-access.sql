-- =====================================================
-- Fix Budget and Transaction Access for Shared Projects
-- This script ensures shared users can view budgets and transactions
-- in projects that have been shared with them
-- =====================================================

-- =====================================================
-- 1. FIX BUDGETS RLS POLICIES FOR PROJECT ACCESS
-- =====================================================

-- Check current policies
SELECT 
    '=== Current RLS Policies on budgets (before fix) ===' as check_type;
SELECT 
    policyname,
    permissive,
    cmd,
    roles,
    qual as using_expression
FROM pg_policies
WHERE schemaname = 'public' 
AND tablename = 'budgets'
ORDER BY cmd, policyname;

-- Drop the old SELECT policy if it exists
DROP POLICY IF EXISTS "Users can view their own budgets" ON public.budgets;
DROP POLICY IF EXISTS "Users can view budgets they own or in shared projects" ON public.budgets;

-- Create the updated SELECT policy that includes project access
CREATE POLICY "Users can view budgets they own or in shared projects"
ON public.budgets
FOR SELECT
TO authenticated
USING (
    -- User owns the budget
    user_id = auth.uid() OR
    -- Budget is shared directly via budget_shares
    EXISTS (
        SELECT 1 FROM public.budget_shares
        WHERE budget_shares.budget_id = budgets.id
        AND budget_shares.shared_with_id = auth.uid()
    ) OR
    -- Budget is in a project that is shared with the user
    (
        project_id IS NOT NULL AND
        EXISTS (
            SELECT 1 FROM public.project_shares
            WHERE project_shares.project_id = budgets.project_id
            AND project_shares.shared_with_id = auth.uid()
        )
    )
);

-- =====================================================
-- 2. FIX TRANSACTIONS RLS POLICIES FOR PROJECT ACCESS
-- =====================================================

-- Check current policies
SELECT 
    '=== Current RLS Policies on transactions (before fix) ===' as check_type;
SELECT 
    policyname,
    permissive,
    cmd,
    roles,
    qual as using_expression
FROM pg_policies
WHERE schemaname = 'public' 
AND tablename = 'transactions'
ORDER BY cmd, policyname;

-- Drop the old SELECT policy if it exists
DROP POLICY IF EXISTS "Users can view their own transactions" ON public.transactions;
DROP POLICY IF EXISTS "Users can view their own transactions or in shared projects" ON public.transactions;

-- Create the updated SELECT policy that includes project access
CREATE POLICY "Users can view their own transactions or in shared projects"
ON public.transactions
FOR SELECT
TO authenticated
USING (
    -- User owns the transaction
    user_id = auth.uid() OR
    -- Transaction is related to a shared budget (legacy support)
    EXISTS (
        SELECT 1 FROM public.budget_shares bs
        INNER JOIN public.budgets b ON bs.budget_id = b.id
        WHERE bs.shared_with_id = auth.uid()
        AND transactions.category = b.category
        AND transactions.date >= b.period_start
        AND transactions.date <= b.period_end
        AND transactions.type = 'expense'
    ) OR
    -- Transaction is in a project that is shared with the user
    (
        project_id IS NOT NULL AND
        EXISTS (
            SELECT 1 FROM public.project_shares
            WHERE project_shares.project_id = transactions.project_id
            AND project_shares.shared_with_id = auth.uid()
        )
    )
);

-- =====================================================
-- 3. VERIFY POLICIES WERE CREATED
-- =====================================================

SELECT 
    '=== Final RLS Policies on budgets (after fix) ===' as check_type;
SELECT 
    policyname,
    permissive,
    cmd,
    roles,
    qual as using_expression
FROM pg_policies
WHERE schemaname = 'public' 
AND tablename = 'budgets'
AND cmd = 'SELECT'
ORDER BY policyname;

SELECT 
    '=== Final RLS Policies on transactions (after fix) ===' as check_type;
SELECT 
    policyname,
    permissive,
    cmd,
    roles,
    qual as using_expression
FROM pg_policies
WHERE schemaname = 'public' 
AND tablename = 'transactions'
AND cmd = 'SELECT'
ORDER BY policyname;

-- =====================================================
-- 4. TEST QUERIES
-- =====================================================

-- Test: Check budgets visible to current user in shared projects
SELECT 
    '=== Test: Budgets visible in shared projects ===' as check_type;
SELECT 
    b.id,
    b.category,
    b.amount,
    b.project_id,
    p.name as project_name,
    CASE 
        WHEN b.user_id = auth.uid() THEN '✅ Owned by you'
        WHEN EXISTS (
            SELECT 1 FROM public.budget_shares bs
            WHERE bs.budget_id = b.id
            AND bs.shared_with_id = auth.uid()
        ) THEN '✅ Shared directly'
        WHEN EXISTS (
            SELECT 1 FROM public.project_shares ps
            WHERE ps.project_id = b.project_id
            AND ps.shared_with_id = auth.uid()
        ) THEN '✅ In shared project'
        ELSE '❌ No access'
    END as access_status
FROM public.budgets b
LEFT JOIN public.projects p ON p.id = b.project_id
WHERE b.user_id = auth.uid()
   OR EXISTS (
       SELECT 1 FROM public.budget_shares bs
       WHERE bs.budget_id = b.id
       AND bs.shared_with_id = auth.uid()
   )
   OR (
       b.project_id IS NOT NULL AND
       EXISTS (
           SELECT 1 FROM public.project_shares ps
           WHERE ps.project_id = b.project_id
           AND ps.shared_with_id = auth.uid()
       )
   )
LIMIT 10;

-- Test: Check transactions visible to current user in shared projects
SELECT 
    '=== Test: Transactions visible in shared projects ===' as check_type;
SELECT 
    t.id,
    t.description,
    t.amount,
    t.project_id,
    p.name as project_name,
    CASE 
        WHEN t.user_id = auth.uid() THEN '✅ Owned by you'
        WHEN EXISTS (
            SELECT 1 FROM public.project_shares ps
            WHERE ps.project_id = t.project_id
            AND ps.shared_with_id = auth.uid()
        ) THEN '✅ In shared project'
        ELSE '❌ No access'
    END as access_status
FROM public.transactions t
LEFT JOIN public.projects p ON p.id = t.project_id
WHERE t.user_id = auth.uid()
   OR (
       t.project_id IS NOT NULL AND
       EXISTS (
           SELECT 1 FROM public.project_shares ps
           WHERE ps.project_id = t.project_id
           AND ps.shared_with_id = auth.uid()
       )
   )
LIMIT 10;

-- =====================================================
-- 5. SUMMARY
-- =====================================================
DO $$ 
BEGIN
    RAISE NOTICE '✅ Budget and Transaction RLS policies updated for project access';
    RAISE NOTICE '✅ Shared users can now view budgets and transactions in shared projects';
    RAISE NOTICE '📊 Run the test queries above to verify access';
END $$;

