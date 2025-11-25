-- =====================================================
-- Diagnose Budget Deletion Issues
-- This script helps identify why budgets cannot be deleted
-- =====================================================

-- 1. Check RLS policies for budgets DELETE operation
SELECT 
    policyname,
    permissive,
    cmd,
    roles,
    qual,
    with_check
FROM pg_policies
WHERE schemaname = 'public' 
AND tablename = 'budgets'
AND cmd = 'DELETE'
ORDER BY policyname;

-- 2. Check if RLS is enabled on budgets table
SELECT 
    tablename,
    rowsecurity as rls_enabled
FROM pg_tables
WHERE schemaname = 'public' 
AND tablename = 'budgets';

-- 3. Check all budgets and their user_id values
SELECT 
    id,
    category,
    amount,
    user_id,
    CASE 
        WHEN user_id IS NULL THEN 'NULL (cannot delete - RLS blocks)'
        WHEN user_id = auth.uid() THEN 'Matches current user (should be deletable)'
        ELSE 'Different user (cannot delete)'
    END as deletion_status,
    created_at
FROM public.budgets
ORDER BY created_at DESC;

-- 4. Check for budgets with NULL user_id (these cannot be deleted)
SELECT 
    COUNT(*) as null_user_id_count,
    'budgets with NULL user_id (cannot delete due to RLS)' as description
FROM public.budgets
WHERE user_id IS NULL;

-- 5. Check for budgets owned by current user
SELECT 
    COUNT(*) as user_budgets_count,
    'budgets owned by current user (should be deletable)' as description
FROM public.budgets
WHERE user_id = auth.uid();

-- 6. Check if there are any foreign key constraints that might prevent deletion
SELECT
    tc.constraint_name,
    tc.table_name,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
    AND ccu.table_schema = tc.table_schema
WHERE tc.constraint_type = 'FOREIGN KEY'
    AND tc.table_name = 'budgets'
    AND ccu.table_name != 'auth.users';

-- 7. Check budget_shares that reference budgets (might prevent cascade delete)
SELECT 
    bs.id as share_id,
    bs.budget_id,
    bs.owner_id,
    bs.shared_with_id,
    b.category as budget_category,
    b.user_id as budget_owner_id
FROM public.budget_shares bs
JOIN public.budgets b ON bs.budget_id = b.id
WHERE b.user_id = auth.uid()
ORDER BY bs.created_at DESC;

-- 8. Test DELETE operation (this will show if RLS blocks it)
-- Uncomment to test (will not actually delete, just show what would be deleted)
-- SELECT id, category, user_id
-- FROM public.budgets
-- WHERE user_id = auth.uid()
-- AND id IN (
--     SELECT id FROM public.budgets WHERE user_id = auth.uid() LIMIT 1
-- );

