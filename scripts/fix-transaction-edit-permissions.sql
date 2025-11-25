-- =====================================================
-- Fix Transaction Edit Permissions for Shared Projects
-- This script allows users with "edit" permission to update
-- transactions in shared projects
-- =====================================================

-- Check current UPDATE policies
SELECT 
    '=== Current RLS Policies on transactions (UPDATE) ===' as check_type;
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
AND cmd = 'UPDATE'
ORDER BY policyname;

-- Drop existing UPDATE policy
DROP POLICY IF EXISTS "Users can update their own transactions" ON public.transactions;
DROP POLICY IF EXISTS "Users can update transactions in shared projects with edit permission" ON public.transactions;

-- Create new UPDATE policy that allows:
-- 1. Users to update their own transactions
-- 2. Users with "edit" permission to update transactions in shared projects
CREATE POLICY "Users can update their own transactions or in shared projects with edit permission"
ON public.transactions
FOR UPDATE
TO authenticated
USING (
    -- User owns the transaction
    user_id = auth.uid() OR
    -- User has edit permission on a project containing this transaction
    (
        project_id IS NOT NULL AND
        EXISTS (
            SELECT 1 FROM public.project_shares
            WHERE project_shares.project_id = transactions.project_id
            AND project_shares.shared_with_id = auth.uid()
            AND project_shares.permission = 'edit'
        )
    )
)
WITH CHECK (
    -- User owns the transaction
    user_id = auth.uid() OR
    -- User has edit permission on a project containing this transaction
    (
        project_id IS NOT NULL AND
        EXISTS (
            SELECT 1 FROM public.project_shares
            WHERE project_shares.project_id = transactions.project_id
            AND project_shares.shared_with_id = auth.uid()
            AND project_shares.permission = 'edit'
        )
    )
);

-- Verify the policy was created
SELECT 
    '=== Final RLS Policy on transactions (UPDATE) ===' as check_type;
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
AND cmd = 'UPDATE'
ORDER BY policyname;

-- Test query: Check which transactions can be updated by current user
SELECT 
    '=== Test: Transactions updatable by current user ===' as check_type;
SELECT 
    t.id,
    t.description,
    t.project_id,
    p.name as project_name,
    CASE 
        WHEN t.user_id = auth.uid() THEN '✅ Can update (owns transaction)'
        WHEN EXISTS (
            SELECT 1 FROM public.project_shares ps
            WHERE ps.project_id = t.project_id
            AND ps.shared_with_id = auth.uid()
            AND ps.permission = 'edit'
        ) THEN '✅ Can update (has edit permission on project)'
        WHEN EXISTS (
            SELECT 1 FROM public.project_shares ps
            WHERE ps.project_id = t.project_id
            AND ps.shared_with_id = auth.uid()
            AND ps.permission = 'view'
        ) THEN '❌ Cannot update (view-only permission)'
        ELSE '❌ Cannot update (no access)'
    END as update_status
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

-- Summary
DO $$ 
BEGIN
    RAISE NOTICE '✅ Transaction UPDATE RLS policy updated';
    RAISE NOTICE '✅ Users with "edit" permission can now update transactions in shared projects';
    RAISE NOTICE '📊 Run the test query above to verify permissions';
END $$;

