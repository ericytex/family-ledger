-- =====================================================
-- Diagnose Transaction Deletion Issues
-- This script helps identify why transactions cannot be deleted
-- =====================================================

-- 1. Check RLS policies for transactions DELETE operation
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
AND cmd = 'DELETE'
ORDER BY policyname;

-- 2. Check if RLS is enabled on transactions table
SELECT 
    tablename,
    rowsecurity as rls_enabled
FROM pg_tables
WHERE schemaname = 'public' 
AND tablename = 'transactions';

-- 3. Check all policies on transactions table (not just DELETE)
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

-- 4. Check for conflicting policies (e.g., ALL operations that might override DELETE)
SELECT 
    'Conflicting policies check' as check_type,
    policyname,
    cmd
FROM pg_policies
WHERE schemaname = 'public' 
AND tablename = 'transactions'
AND cmd = 'ALL';

-- 5. Check transactions and their user_id values
SELECT 
    id,
    description,
    category,
    amount,
    user_id,
    CASE 
        WHEN user_id IS NULL THEN 'NULL (cannot delete - RLS blocks)'
        WHEN user_id = auth.uid() THEN 'Matches current user (should be deletable)'
        ELSE 'Different user (cannot delete)'
    END as deletion_status,
    created_at
FROM public.transactions
ORDER BY created_at DESC
LIMIT 20;

-- 6. Check for transactions with NULL user_id (these cannot be deleted)
SELECT 
    COUNT(*) as null_user_id_count,
    'transactions with NULL user_id (cannot delete due to RLS)' as description
FROM public.transactions
WHERE user_id IS NULL;

-- 7. Check for transactions owned by current user
SELECT 
    COUNT(*) as user_transactions_count,
    'transactions owned by current user (should be deletable)' as description
FROM public.transactions
WHERE user_id = auth.uid();

-- 8. Test DELETE operation (this will show what would be deleted)
-- Uncomment to test (will not actually delete, just show what would be deleted)
-- SELECT id, description, user_id
-- FROM public.transactions
-- WHERE user_id = auth.uid()
-- AND id IN (
--     SELECT id FROM public.transactions WHERE user_id = auth.uid() LIMIT 1
-- );

