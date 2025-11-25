-- =====================================================
-- Fix Project Sharing RLS Policies
-- This script ensures shared users can view projects
-- =====================================================

-- First, check current policies
SELECT 
    '=== Current RLS Policies on projects (before fix) ===' as check_type;
SELECT 
    policyname,
    permissive,
    cmd,
    roles,
    qual as using_expression
FROM pg_policies
WHERE schemaname = 'public' 
AND tablename = 'projects'
ORDER BY cmd, policyname;

-- Drop all existing policies on projects to start fresh
DROP POLICY IF EXISTS "Users can view projects they own or are shared with" ON public.projects;
DROP POLICY IF EXISTS "Users can create their own projects" ON public.projects;
DROP POLICY IF EXISTS "Users can update their own projects" ON public.projects;
DROP POLICY IF EXISTS "Users can delete their own projects" ON public.projects;
DROP POLICY IF EXISTS "Allow anonymous access to projects" ON public.projects;
DROP POLICY IF EXISTS "Authenticated users can manage projects" ON public.projects;

-- Recreate all policies cleanly
-- 1. SELECT policy - CRITICAL for shared users to see projects
CREATE POLICY "Users can view projects they own or are shared with"
ON public.projects
FOR SELECT
TO authenticated
USING (
    owner_id = auth.uid() OR
    EXISTS (
        SELECT 1 FROM public.project_shares
        WHERE project_shares.project_id = projects.id
        AND project_shares.shared_with_id = auth.uid()
    )
);

-- 2. INSERT policy
CREATE POLICY "Users can create their own projects"
ON public.projects
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = owner_id);

-- 3. UPDATE policy
CREATE POLICY "Users can update their own projects"
ON public.projects
FOR UPDATE
TO authenticated
USING (
    owner_id = auth.uid() OR
    EXISTS (
        SELECT 1 FROM public.project_shares
        WHERE project_shares.project_id = projects.id
        AND project_shares.shared_with_id = auth.uid()
        AND project_shares.permission = 'edit'
    )
)
WITH CHECK (
    owner_id = auth.uid() OR
    EXISTS (
        SELECT 1 FROM public.project_shares
        WHERE project_shares.project_id = projects.id
        AND project_shares.shared_with_id = auth.uid()
        AND project_shares.permission = 'edit'
    )
);

-- 4. DELETE policy
CREATE POLICY "Users can delete their own projects"
ON public.projects
FOR DELETE
TO authenticated
USING (owner_id = auth.uid());

-- Now fix project_shares RLS policies
SELECT 
    '=== Current RLS Policies on project_shares (before fix) ===' as check_type;
SELECT 
    policyname,
    permissive,
    cmd,
    roles,
    qual as using_expression
FROM pg_policies
WHERE schemaname = 'public' 
AND tablename = 'project_shares'
ORDER BY cmd, policyname;

-- Drop all existing policies on project_shares
DROP POLICY IF EXISTS "Users can view shares they own or are shared with" ON public.project_shares;
DROP POLICY IF EXISTS "Project owners can create shares" ON public.project_shares;
DROP POLICY IF EXISTS "Project owners can delete shares" ON public.project_shares;
DROP POLICY IF EXISTS "Allow anonymous access to project_shares" ON public.project_shares;

-- Recreate project_shares policies
-- 1. SELECT policy - Users can view shares they own or are shared with
CREATE POLICY "Users can view shares they own or are shared with"
ON public.project_shares
FOR SELECT
TO authenticated
USING (
    owner_id = auth.uid() OR
    shared_with_id = auth.uid()
);

-- 2. INSERT policy - Project owners can create shares
CREATE POLICY "Project owners can create shares"
ON public.project_shares
FOR INSERT
TO authenticated
WITH CHECK (
    auth.uid() = owner_id AND
    EXISTS (
        SELECT 1 FROM public.projects
        WHERE projects.id = project_shares.project_id
        AND projects.owner_id = auth.uid()
    )
);

-- 3. DELETE policy - Project owners can delete shares
CREATE POLICY "Project owners can delete shares"
ON public.project_shares
FOR DELETE
TO authenticated
USING (auth.uid() = owner_id);

-- Allow anonymous access for backward compatibility (consider removing in production)
CREATE POLICY "Allow anonymous access to projects"
ON public.projects
FOR ALL
TO anon
USING (true)
WITH CHECK (true);

CREATE POLICY "Allow anonymous access to project_shares"
ON public.project_shares
FOR ALL
TO anon
USING (true)
WITH CHECK (true);

-- Verify all policies were created
SELECT 
    '=== Final RLS Policies on projects (after fix) ===' as check_type;
SELECT 
    policyname,
    permissive,
    cmd,
    roles,
    qual as using_expression
FROM pg_policies
WHERE schemaname = 'public' 
AND tablename = 'projects'
ORDER BY cmd, policyname;

SELECT 
    '=== Final RLS Policies on project_shares (after fix) ===' as check_type;
SELECT 
    policyname,
    permissive,
    cmd,
    roles,
    qual as using_expression
FROM pg_policies
WHERE schemaname = 'public' 
AND tablename = 'project_shares'
ORDER BY cmd, policyname;

-- Test query: Check if shared projects are visible
SELECT 
    '=== Test: Projects visible to current user ===' as check_type;
SELECT 
    p.id,
    p.name,
    p.owner_id,
    auth.uid() as current_user_id,
    CASE 
        WHEN p.owner_id = auth.uid() THEN '✅ Owned by you'
        WHEN EXISTS (
            SELECT 1 FROM public.project_shares ps
            WHERE ps.project_id = p.id
            AND ps.shared_with_id = auth.uid()
        ) THEN '✅ Shared with you'
        ELSE '❌ No access'
    END as access_status
FROM public.projects p
WHERE p.owner_id = auth.uid()
   OR EXISTS (
       SELECT 1 FROM public.project_shares ps
       WHERE ps.project_id = p.id
       AND ps.shared_with_id = auth.uid()
   );

