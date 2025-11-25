-- =====================================================
-- Fix NULL user_id Budgets
-- This script assigns NULL user_id budgets to the current authenticated user
-- Run this in Supabase SQL Editor while logged in as the user who owns the budgets
-- =====================================================

-- First, check how many budgets have NULL user_id
SELECT 
    COUNT(*) as null_user_id_count,
    'budgets with NULL user_id' as description
FROM public.budgets
WHERE user_id IS NULL;

-- Show which budgets have NULL user_id
SELECT 
    id,
    category,
    amount,
    period_type,
    period_start,
    period_end,
    user_id,
    created_at
FROM public.budgets
WHERE user_id IS NULL
ORDER BY created_at DESC;

-- Update NULL user_id budgets to the current authenticated user
-- NOTE: This will only work if you run it while authenticated as the user
-- If you have multiple users, you may need to manually assign budgets to the correct user
UPDATE public.budgets
SET user_id = auth.uid()
WHERE user_id IS NULL
AND auth.uid() IS NOT NULL;

-- Verify the update
SELECT 
    COUNT(*) as remaining_null_count,
    'budgets still with NULL user_id' as description
FROM public.budgets
WHERE user_id IS NULL;

-- Alternative: If you know the specific user_id, you can assign budgets manually
-- Replace 'YOUR_USER_ID_HERE' with the actual user UUID
-- UPDATE public.budgets
-- SET user_id = 'YOUR_USER_ID_HERE'::uuid
-- WHERE user_id IS NULL;

