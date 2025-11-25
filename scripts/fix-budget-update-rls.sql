-- =====================================================
-- Fix Budget UPDATE RLS Policy
-- This script fixes the RLS policy that's blocking budget updates
-- =====================================================

-- First, check all current policies on budgets table
SELECT 
    '=== Current RLS Policies on public.budgets (before fix) ===' as check_type;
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

-- Check for budgets with NULL user_id (these cannot be updated due to RLS)
SELECT 
    '=== Budgets with NULL user_id ===' as check_type;
SELECT 
    id,
    category,
    user_id,
    CASE 
        WHEN user_id IS NULL THEN '❌ Cannot update (NULL user_id)'
        WHEN user_id = auth.uid() THEN '✅ Can update (user_id matches)'
        ELSE '❌ Cannot update (user_id mismatch)'
    END as update_status
FROM public.budgets
ORDER BY created_at DESC
LIMIT 10;

-- Drop all existing policies on budgets table to start fresh
DO $$
BEGIN
    RAISE NOTICE '--- Dropping existing RLS policies on public.budgets ---';
    DROP POLICY IF EXISTS "Users can view their own budgets" ON public.budgets;
    DROP POLICY IF EXISTS "Users can create their own budgets" ON public.budgets;
    DROP POLICY IF EXISTS "Users can update their own budgets" ON public.budgets;
    DROP POLICY IF EXISTS "Users can delete their own budgets" ON public.budgets;
    DROP POLICY IF EXISTS "Allow anonymous access to budgets" ON public.budgets;
    DROP POLICY IF EXISTS "Authenticated users can manage budgets" ON public.budgets;
    DROP POLICY IF EXISTS "Allow all operations on budgets" ON public.budgets;
END $$;

-- Recreate policies in a clean, consistent order
DO $$
BEGIN
    RAISE NOTICE '--- Recreating RLS policies on public.budgets ---';

    -- Policy: Users can view their own budgets (and shared ones)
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
    RAISE NOTICE '✅ Created "Users can view their own budgets" policy';

    -- Policy: Users can create their own budgets
    CREATE POLICY "Users can create their own budgets"
    ON public.budgets
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);
    RAISE NOTICE '✅ Created "Users can create their own budgets" policy';

    -- Policy: Users can update their own budgets (CRITICAL - this is what was broken)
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
    RAISE NOTICE '✅ Created "Users can update their own budgets" policy';

    -- Policy: Users can delete their own budgets
    CREATE POLICY "Users can delete their own budgets"
    ON public.budgets
    FOR DELETE
    TO authenticated
    USING (user_id = auth.uid());
    RAISE NOTICE '✅ Created "Users can delete their own budgets" policy';

    -- Allow anonymous access for backward compatibility (consider removing in production)
    CREATE POLICY "Allow anonymous access to budgets"
    ON public.budgets
    FOR ALL
    TO anon
    USING (true)
    WITH CHECK (true);
    RAISE NOTICE '✅ Created "Allow anonymous access to budgets" policy';
END $$;

-- Verify the policies were created
SELECT 
    '=== Final RLS Policies on public.budgets (after fix) ===' as check_type;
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

-- Test: Check which budgets are updatable by the current user
SELECT 
    '=== Test: Budgets updatable by current user (auth.uid() = ' || auth.uid()::text || ') ===' as check_type;
SELECT 
    id,
    category,
    user_id,
    CASE 
        WHEN user_id = auth.uid() THEN '✅ Can update (user_id matches)'
        WHEN user_id IS NULL THEN '❌ Cannot update (NULL user_id - needs to be assigned)'
        ELSE '❌ Cannot update (user_id mismatch)'
    END as update_status
FROM public.budgets
WHERE user_id = auth.uid()
ORDER BY created_at DESC;

-- Check for budgets with NULL user_id that need to be assigned
SELECT 
    '=== Budgets with NULL user_id (need assignment) ===' as check_type;
SELECT 
    COUNT(*) as null_user_id_count,
    'These budgets need to be assigned to a user before they can be updated' as note
FROM public.budgets
WHERE user_id IS NULL;

