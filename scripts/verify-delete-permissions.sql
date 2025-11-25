-- =====================================================
-- Verify Delete Permissions for Transactions
-- Run this in Supabase Dashboard SQL Editor
-- =====================================================

-- Check if DELETE policy exists for transactions
SELECT 
    policyname,
    cmd as command,
    qual as using_expression,
    with_check as with_check_expression
FROM pg_policies
WHERE schemaname = 'public' 
AND tablename = 'transactions'
AND cmd = 'DELETE';

-- Check if user_id column exists and has data
SELECT 
    COUNT(*) as total_transactions,
    COUNT(DISTINCT user_id) as unique_users,
    COUNT(CASE WHEN user_id IS NULL THEN 1 END) as null_user_ids
FROM public.transactions;

-- Test if a user can delete their own transaction (replace with actual user_id)
-- This will show if RLS is blocking the delete
SELECT 
    'To test deletion, run:' as instruction,
    'DELETE FROM public.transactions WHERE id = ''<transaction-id>'' AND user_id = auth.uid();' as test_query;

-- Check RLS is enabled
SELECT 
    tablename,
    rowsecurity as rls_enabled
FROM pg_tables
WHERE schemaname = 'public' 
AND tablename = 'transactions';

