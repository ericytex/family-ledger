-- =====================================================
-- Fix Budget DELETE RLS Policy
-- This script fixes the RLS policy that's blocking budget deletion
-- =====================================================

-- First, check ALL policies on budgets table (not just DELETE)
SELECT 
    policyname,
    permissive,
    cmd,
    roles,
    qual as using_expression,
    with_check
FROM pg_policies
WHERE schemaname = 'public' 
AND tablename = 'budgets'
ORDER BY cmd, policyname;

-- Check if there are any conflicting policies (e.g., ALL operations that might override DELETE)
SELECT 
    'Conflicting policies check' as check_type,
    policyname,
    cmd
FROM pg_policies
WHERE schemaname = 'public' 
AND tablename = 'budgets'
AND cmd = 'ALL';

-- Drop ALL existing policies on budgets to start completely fresh
DROP POLICY IF EXISTS "Users can delete their own budgets" ON public.budgets;
DROP POLICY IF EXISTS "Users can view their own budgets" ON public.budgets;
DROP POLICY IF EXISTS "Users can create their own budgets" ON public.budgets;
DROP POLICY IF EXISTS "Users can update their own budgets" ON public.budgets;
DROP POLICY IF EXISTS "Authenticated users can manage budgets" ON public.budgets;
DROP POLICY IF EXISTS "Allow anonymous access to budgets" ON public.budgets;
DROP POLICY IF EXISTS "Allow all operations on budgets" ON public.budgets;

-- Recreate all policies cleanly
-- 1. SELECT policy
CREATE POLICY "Users can view their own budgets"
ON public.budgets
FOR SELECT
TO authenticated
USING (
    user_id = auth.uid() OR
    EXISTS (
        SELECT 1 FROM public.budget_shares
        WHERE budget_shares.budget_id = budgets.id
        AND budget_shares.shared_with_id = auth.uid()
    )
);

-- 2. INSERT policy
CREATE POLICY "Users can create their own budgets"
ON public.budgets
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- 3. UPDATE policy
CREATE POLICY "Users can update their own budgets"
ON public.budgets
FOR UPDATE
TO authenticated
USING (
    user_id = auth.uid() OR
    EXISTS (
        SELECT 1 FROM public.budget_shares
        WHERE budget_shares.budget_id = budgets.id
        AND budget_shares.shared_with_id = auth.uid()
        AND budget_shares.permission = 'edit'
    )
)
WITH CHECK (
    user_id = auth.uid() OR
    EXISTS (
        SELECT 1 FROM public.budget_shares
        WHERE budget_shares.budget_id = budgets.id
        AND budget_shares.shared_with_id = auth.uid()
        AND budget_shares.permission = 'edit'
    )
);

-- 4. DELETE policy (the critical one)
CREATE POLICY "Users can delete their own budgets"
ON public.budgets
FOR DELETE
TO authenticated
USING (user_id = auth.uid());

-- 5. Anonymous access (for backward compatibility)
CREATE POLICY "Allow anonymous access to budgets"
ON public.budgets
FOR ALL
TO anon
USING (true)
WITH CHECK (true);

-- Verify all policies were created correctly
SELECT 
    '=== ALL POLICIES ON BUDGETS ===' as section,
    policyname,
    cmd,
    roles,
    qual as using_expression
FROM pg_policies
WHERE schemaname = 'public' 
AND tablename = 'budgets'
ORDER BY cmd, policyname;

-- Test: Check if we can see budgets for deletion (this should work)
SELECT 
    '=== BUDGETS YOU CAN DELETE ===' as section,
    id,
    category,
    user_id,
    auth.uid() as current_user_id,
    CASE 
        WHEN user_id = auth.uid() THEN '✅ Can delete (user_id matches)'
        WHEN user_id IS NULL THEN '❌ Cannot delete (NULL user_id)'
        ELSE '❌ Cannot delete (user_id mismatch)'
    END as deletion_status
FROM public.budgets
WHERE user_id = auth.uid();

-- Test DELETE operation (this will show what would be deleted)
-- Uncomment the line below to actually test deletion of one budget
-- DELETE FROM public.budgets WHERE user_id = auth.uid() AND id IN (SELECT id FROM public.budgets WHERE user_id = auth.uid() LIMIT 1) RETURNING id, category;

