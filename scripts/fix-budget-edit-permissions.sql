-- =====================================================
-- Fix Budget Edit Permissions for Shared Budgets
-- This script allows users with "edit" permission to update
-- budgets that are shared with them
-- =====================================================

-- Check current UPDATE policies
SELECT 
    '=== Current RLS Policies on budgets (UPDATE) ===' as check_type;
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
AND cmd = 'UPDATE'
ORDER BY policyname;

-- Drop existing UPDATE policy
DROP POLICY IF EXISTS "Users can update their own budgets" ON public.budgets;
DROP POLICY IF EXISTS "Users can update budgets shared with them with edit permission" ON public.budgets;

-- Create new UPDATE policy that allows:
-- 1. Users to update their own budgets
-- 2. Users with "edit" permission to update budgets shared with them (via budget_shares)
-- 3. Users with "edit" permission to update budgets in shared projects (via project_shares)
CREATE POLICY "Users can update their own budgets or shared budgets with edit permission"
ON public.budgets
FOR UPDATE
TO authenticated
USING (
    -- User owns the budget
    user_id = auth.uid() OR
    -- User has edit permission on a budget shared with them
    (
        EXISTS (
            SELECT 1 FROM public.budget_shares
            WHERE budget_shares.budget_id = budgets.id
            AND budget_shares.shared_with_id = auth.uid()
            AND budget_shares.permission = 'edit'
        )
    ) OR
    -- User has edit permission on a project containing this budget
    (
        project_id IS NOT NULL AND
        EXISTS (
            SELECT 1 FROM public.project_shares
            WHERE project_shares.project_id = budgets.project_id
            AND project_shares.shared_with_id = auth.uid()
            AND project_shares.permission = 'edit'
        )
    )
)
WITH CHECK (
    -- User owns the budget
    user_id = auth.uid() OR
    -- User has edit permission on a budget shared with them
    (
        EXISTS (
            SELECT 1 FROM public.budget_shares
            WHERE budget_shares.budget_id = budgets.id
            AND budget_shares.shared_with_id = auth.uid()
            AND budget_shares.permission = 'edit'
        )
    ) OR
    -- User has edit permission on a project containing this budget
    (
        project_id IS NOT NULL AND
        EXISTS (
            SELECT 1 FROM public.project_shares
            WHERE project_shares.project_id = budgets.project_id
            AND project_shares.shared_with_id = auth.uid()
            AND project_shares.permission = 'edit'
        )
    )
);

-- Verify the policy was created
SELECT 
    '=== Final RLS Policy on budgets (UPDATE) ===' as check_type;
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
AND cmd = 'UPDATE'
ORDER BY policyname;

-- Test query: Check which budgets can be updated by current user
SELECT 
    '=== Test: Budgets updatable by current user ===' as check_type;
SELECT 
    b.id,
    b.category,
    b.project_id,
    p.name as project_name,
    CASE 
        WHEN b.user_id = auth.uid() THEN '✅ Can update (owns budget)'
        WHEN EXISTS (
            SELECT 1 FROM public.budget_shares bs
            WHERE bs.budget_id = b.id
            AND bs.shared_with_id = auth.uid()
            AND bs.permission = 'edit'
        ) THEN '✅ Can update (has edit permission on budget)'
        WHEN EXISTS (
            SELECT 1 FROM public.project_shares ps
            WHERE ps.project_id = b.project_id
            AND ps.shared_with_id = auth.uid()
            AND ps.permission = 'edit'
        ) THEN '✅ Can update (has edit permission on project)'
        WHEN EXISTS (
            SELECT 1 FROM public.budget_shares bs
            WHERE bs.budget_id = b.id
            AND bs.shared_with_id = auth.uid()
            AND bs.permission = 'view'
        ) THEN '❌ Cannot update (view-only permission)'
        ELSE '❌ Cannot update (no access)'
    END as update_status
FROM public.budgets b
LEFT JOIN public.projects p ON p.id = b.project_id
WHERE b.user_id = auth.uid()
   OR (
       EXISTS (
           SELECT 1 FROM public.budget_shares bs
           WHERE bs.budget_id = b.id
           AND bs.shared_with_id = auth.uid()
       )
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

-- Summary
DO $$ 
BEGIN
    RAISE NOTICE '✅ Budget UPDATE RLS policy updated';
    RAISE NOTICE '✅ Users with "edit" permission can now update shared budgets';
    RAISE NOTICE '✅ Users with "edit" permission can now update budgets in shared projects';
    RAISE NOTICE '📊 Run the test query above to verify permissions';
END $$;

