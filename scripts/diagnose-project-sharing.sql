-- =====================================================
-- Diagnose Project Sharing Issues
-- This script helps identify why shared projects aren't visible
-- =====================================================

-- 1. Check if project_shares table exists and has data
SELECT 
    '=== PROJECT_SHARES TABLE ===' as check_type;
SELECT 
    id,
    project_id,
    owner_id,
    shared_with_id,
    permission,
    created_at
FROM public.project_shares
ORDER BY created_at DESC
LIMIT 10;

-- 2. Check if user_profiles table has the handle "recoai347"
SELECT 
    '=== USER PROFILE FOR recoai347 ===' as check_type;
SELECT 
    id,
    handle,
    display_name,
    created_at
FROM public.user_profiles
WHERE handle = 'recoai347';

-- 3. Check all user profiles to see available handles
SELECT 
    '=== ALL USER PROFILES ===' as check_type;
SELECT 
    id,
    handle,
    display_name,
    created_at
FROM public.user_profiles
ORDER BY handle;

-- 4. Check projects table
SELECT 
    '=== PROJECTS TABLE ===' as check_type;
SELECT 
    id,
    name,
    owner_id,
    created_at
FROM public.projects
ORDER BY created_at DESC
LIMIT 10;

-- 5. Check RLS policies on projects table
SELECT 
    '=== RLS POLICIES ON PROJECTS ===' as check_type;
SELECT 
    policyname,
    permissive,
    cmd,
    roles,
    qual as using_expression,
    with_check
FROM pg_policies
WHERE schemaname = 'public' 
AND tablename = 'projects'
ORDER BY cmd, policyname;

-- 6. Check RLS policies on project_shares table
SELECT 
    '=== RLS POLICIES ON PROJECT_SHARES ===' as check_type;
SELECT 
    policyname,
    permissive,
    cmd,
    roles,
    qual as using_expression,
    with_check
FROM pg_policies
WHERE schemaname = 'public' 
AND tablename = 'project_shares'
ORDER BY cmd, policyname;

-- 7. Test: Check what projects a specific user can see
-- Replace 'USER_ID_HERE' with the actual user ID from auth.users
SELECT 
    '=== TEST: Projects visible to current user ===' as check_type;
SELECT 
    p.id,
    p.name,
    p.owner_id,
    CASE 
        WHEN p.owner_id = auth.uid() THEN 'Owned'
        WHEN EXISTS (
            SELECT 1 FROM public.project_shares ps
            WHERE ps.project_id = p.id
            AND ps.shared_with_id = auth.uid()
        ) THEN 'Shared'
        ELSE 'No Access'
    END as access_type
FROM public.projects p
WHERE p.owner_id = auth.uid()
   OR EXISTS (
       SELECT 1 FROM public.project_shares ps
       WHERE ps.project_id = p.id
       AND ps.shared_with_id = auth.uid()
   );

-- 8. Check project shares for a specific handle
-- This will show if the share was created correctly
SELECT 
    '=== PROJECT SHARES FOR recoai347 ===' as check_type;
SELECT 
    ps.id as share_id,
    ps.project_id,
    ps.owner_id,
    ps.shared_with_id,
    ps.permission,
    p.name as project_name,
    up_owner.handle as owner_handle,
    up_shared.handle as shared_with_handle
FROM public.project_shares ps
LEFT JOIN public.projects p ON p.id = ps.project_id
LEFT JOIN public.user_profiles up_owner ON up_owner.id = ps.owner_id
LEFT JOIN public.user_profiles up_shared ON up_shared.id = ps.shared_with_id
WHERE up_shared.handle = 'recoai347'
   OR up_owner.handle = 'recoai347';

-- 9. Verify the share relationship
SELECT 
    '=== VERIFY SHARE RELATIONSHIP ===' as check_type;
SELECT 
    ps.id,
    ps.project_id,
    ps.shared_with_id,
    p.name as project_name,
    up.handle as shared_with_handle,
    CASE 
        WHEN p.id IS NULL THEN '❌ Project not found'
        WHEN up.id IS NULL THEN '❌ User profile not found'
        WHEN ps.shared_with_id IS NULL THEN '❌ shared_with_id is NULL'
        ELSE '✅ Share relationship looks correct'
    END as status
FROM public.project_shares ps
LEFT JOIN public.projects p ON p.id = ps.project_id
LEFT JOIN public.user_profiles up ON up.id = ps.shared_with_id
ORDER BY ps.created_at DESC
LIMIT 10;

