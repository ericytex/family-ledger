-- =====================================================
-- Test Transaction Insert
-- Run this to verify transaction insertion works
-- =====================================================

-- First, check if you're authenticated
SELECT 
    auth.uid() as current_user_id,
    auth.email() as current_user_email;

-- Test inserting a transaction (replace with your user ID if needed)
-- This will only work if you're logged in via Supabase Dashboard
DO $$
DECLARE
    test_user_id UUID;
    test_transaction_id UUID;
BEGIN
    -- Get current user
    test_user_id := auth.uid();
    
    IF test_user_id IS NULL THEN
        RAISE EXCEPTION 'No authenticated user. Please make sure you are logged in.';
    END IF;
    
    RAISE NOTICE 'Testing transaction insert for user: %', test_user_id;
    
    -- Try to insert a test transaction
    INSERT INTO public.transactions (user_id, date, description, category, amount, type)
    VALUES (test_user_id, CURRENT_DATE, 'Test Transaction', 'Other', 1000, 'expense')
    RETURNING id INTO test_transaction_id;
    
    RAISE NOTICE '✅ Successfully inserted test transaction with ID: %', test_transaction_id;
    
    -- Clean up - delete the test transaction
    DELETE FROM public.transactions WHERE id = test_transaction_id;
    RAISE NOTICE '🧹 Cleaned up test transaction';
    
    RAISE NOTICE '✅ Transaction insertion is working correctly!';
END $$;

-- =====================================================
-- Check RLS Policies
-- =====================================================
SELECT 
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies
WHERE schemaname = 'public' 
AND tablename = 'transactions'
ORDER BY policyname;

-- =====================================================
-- Check if user_id column exists and has data
-- =====================================================
SELECT 
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'transactions'
AND column_name = 'user_id';

-- Check existing transactions
SELECT 
    COUNT(*) as total_transactions,
    COUNT(DISTINCT user_id) as unique_users,
    COUNT(*) FILTER (WHERE user_id IS NULL) as null_user_ids
FROM public.transactions;

