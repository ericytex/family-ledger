-- =====================================================
-- Verify Project Columns Exist
-- Run this in Supabase Dashboard SQL Editor
-- =====================================================

-- Check if project_id column exists in transactions table
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' 
            AND table_name = 'transactions' 
            AND column_name = 'project_id'
        ) THEN '✅ transactions.project_id: EXISTS'
        ELSE '❌ transactions.project_id: MISSING'
    END as transactions_check;

-- Check if project_id column exists in budgets table
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' 
            AND table_name = 'budgets' 
            AND column_name = 'project_id'
        ) THEN '✅ budgets.project_id: EXISTS'
        ELSE '❌ budgets.project_id: MISSING'
    END as budgets_check;

-- Check if projects table exists
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'projects'
        ) THEN '✅ projects table: EXISTS'
        ELSE '❌ projects table: MISSING'
    END as projects_table_check;

-- Check if project_shares table exists
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'project_shares'
        ) THEN '✅ project_shares table: EXISTS'
        ELSE '❌ project_shares table: MISSING'
    END as project_shares_check;

-- Show column details for transactions.project_id
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_schema = 'public' 
AND table_name = 'transactions' 
AND column_name = 'project_id';

-- Show column details for budgets.project_id
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_schema = 'public' 
AND table_name = 'budgets' 
AND column_name = 'project_id';

