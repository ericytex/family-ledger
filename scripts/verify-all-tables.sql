-- =====================================================
-- Verify All Tables Exist
-- Run this to check what tables are in the database
-- 
-- NOTE: This script only CHECKS - it does NOT create tables
-- To auto-create missing tables, run: ensure-all-tables.sql
-- =====================================================

-- Check all tables in public schema
SELECT 
    table_name,
    CASE 
        WHEN table_name = 'transactions' THEN '✅ Core table'
        WHEN table_name = 'budgets' THEN '✅ Budget table'
        WHEN table_name = 'user_profiles' THEN '✅ User profiles'
        WHEN table_name = 'budget_shares' THEN '✅ Budget sharing'
        ELSE '⚠️  Other table'
    END as status
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_type = 'BASE TABLE'
ORDER BY table_name;

-- Detailed check for each required table
SELECT 
    '=== REQUIRED TABLES CHECK ===' as check_type
UNION ALL
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_schema = 'public' AND table_name = 'transactions'
        ) THEN '✅ transactions table: EXISTS'
        ELSE '❌ transactions table: MISSING'
    END
UNION ALL
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_schema = 'public' AND table_name = 'budgets'
        ) THEN '✅ budgets table: EXISTS'
        ELSE '❌ budgets table: MISSING'
    END
UNION ALL
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_schema = 'public' AND table_name = 'user_profiles'
        ) THEN '✅ user_profiles table: EXISTS'
        ELSE '❌ user_profiles table: MISSING'
    END
UNION ALL
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_schema = 'public' AND table_name = 'budget_shares'
        ) THEN '✅ budget_shares table: EXISTS'
        ELSE '❌ budget_shares table: MISSING'
    END;

-- Check columns for transactions table
SELECT 
    '=== transactions TABLE COLUMNS ===' as section,
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'transactions'
ORDER BY ordinal_position;

-- Check columns for budgets table
SELECT 
    '=== budgets TABLE COLUMNS ===' as section,
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'budgets'
ORDER BY ordinal_position;

-- Check columns for user_profiles table
SELECT 
    '=== user_profiles TABLE COLUMNS ===' as section,
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'user_profiles'
ORDER BY ordinal_position;

-- Check columns for budget_shares table
SELECT 
    '=== budget_shares TABLE COLUMNS ===' as section,
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'budget_shares'
ORDER BY ordinal_position;

