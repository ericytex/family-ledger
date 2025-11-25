-- =====================================================
-- Verify Transaction Setup
-- Run this to check if transactions can be added
-- =====================================================

-- 1. Check if user_id column exists
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' 
            AND table_name = 'transactions' 
            AND column_name = 'user_id'
        ) THEN '✅ user_id column exists'
        ELSE '❌ user_id column MISSING - Run migration!'
    END as column_check;

-- 2. Check RLS policies
SELECT 
    policyname,
    cmd,
    CASE 
        WHEN cmd = 'INSERT' THEN '✅ Insert policy exists'
        WHEN cmd = 'SELECT' THEN '✅ Select policy exists'
        WHEN cmd = 'UPDATE' THEN '✅ Update policy exists'
        WHEN cmd = 'DELETE' THEN '✅ Delete policy exists'
        ELSE '⚠️  Policy exists'
    END as status
FROM pg_policies
WHERE schemaname = 'public' 
AND tablename = 'transactions'
ORDER BY cmd;

-- 3. Check if insert policy allows authenticated users
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM pg_policies
            WHERE schemaname = 'public'
            AND tablename = 'transactions'
            AND policyname = 'Users can insert their own transactions'
            AND cmd = 'INSERT'
        ) THEN '✅ Insert policy correctly configured'
        ELSE '❌ Insert policy MISSING or INCORRECT'
    END as insert_policy_check;

-- 4. Check for anonymous access (for backward compatibility)
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM pg_policies
            WHERE schemaname = 'public'
            AND tablename = 'transactions'
            AND policyname = 'Allow anonymous access to transactions'
        ) THEN '✅ Anonymous access enabled (for development)'
        ELSE '⚠️  No anonymous access (auth required)'
    END as anonymous_check;

-- 5. Test: Try to get current user (if running as authenticated user)
SELECT 
    CASE 
        WHEN auth.uid() IS NOT NULL THEN 
            '✅ Authenticated as: ' || auth.uid()::text
        ELSE 
            '⚠️  Not authenticated (this is OK if running from dashboard)'
    END as auth_status;

-- 6. Summary
SELECT 
    '=== SETUP SUMMARY ===' as summary
UNION ALL
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' 
            AND table_name = 'transactions' 
            AND column_name = 'user_id'
        ) THEN '✅ user_id column: EXISTS'
        ELSE '❌ user_id column: MISSING'
    END
UNION ALL
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM pg_policies
            WHERE schemaname = 'public'
            AND tablename = 'transactions'
            AND policyname = 'Users can insert their own transactions'
        ) THEN '✅ Insert policy: EXISTS'
        ELSE '❌ Insert policy: MISSING'
    END
UNION ALL
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM pg_policies
            WHERE schemaname = 'public'
            AND tablename = 'transactions'
            AND policyname = 'Users can view their own transactions'
        ) THEN '✅ View policy: EXISTS'
        ELSE '❌ View policy: MISSING'
    END;

-- =====================================================
-- If policies are missing, run this to create them:
-- =====================================================
/*
-- Create insert policy if missing
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'transactions' 
        AND policyname = 'Users can insert their own transactions'
    ) THEN
        CREATE POLICY "Users can insert their own transactions"
        ON public.transactions
        FOR INSERT
        TO authenticated
        WITH CHECK (user_id = auth.uid());
        
        RAISE NOTICE '✅ Created insert policy';
    ELSE
        RAISE NOTICE '✅ Insert policy already exists';
    END IF;
END $$;
*/

