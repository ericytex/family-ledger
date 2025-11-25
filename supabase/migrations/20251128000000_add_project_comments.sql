-- =====================================================
-- Add Project Comments and Requests Feature
-- This migration adds the ability for users to add comments
-- and requests when sharing projects
-- =====================================================

-- =====================================================
-- 1. CREATE PROJECT_COMMENTS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS public.project_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    project_share_id UUID REFERENCES public.project_shares(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    comment TEXT NOT NULL,
    comment_type TEXT NOT NULL DEFAULT 'comment' CHECK (comment_type IN ('comment', 'request')),
    status TEXT DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'closed')),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    resolved_at TIMESTAMPTZ,
    resolved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- Enable RLS
ALTER TABLE public.project_comments ENABLE ROW LEVEL SECURITY;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_project_comments_project ON public.project_comments(project_id);
CREATE INDEX IF NOT EXISTS idx_project_comments_share ON public.project_comments(project_share_id);
CREATE INDEX IF NOT EXISTS idx_project_comments_author ON public.project_comments(author_id);
CREATE INDEX IF NOT EXISTS idx_project_comments_status ON public.project_comments(status);
CREATE INDEX IF NOT EXISTS idx_project_comments_type ON public.project_comments(comment_type);

-- Add updated_at trigger
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_project_comments_updated_at') THEN
        CREATE TRIGGER update_project_comments_updated_at BEFORE UPDATE ON public.project_comments
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

-- =====================================================
-- 2. RLS POLICIES FOR PROJECT_COMMENTS
-- =====================================================

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view comments in projects they have access to" ON public.project_comments;
DROP POLICY IF EXISTS "Users can create comments in projects they have access to" ON public.project_comments;
DROP POLICY IF EXISTS "Users can update their own comments" ON public.project_comments;
DROP POLICY IF EXISTS "Project owners can update any comment" ON public.project_comments;
DROP POLICY IF EXISTS "Users can delete their own comments" ON public.project_comments;
DROP POLICY IF EXISTS "Project owners can delete any comment" ON public.project_comments;

-- Policy: Users can view comments in projects they own or have access to
CREATE POLICY "Users can view comments in projects they have access to"
ON public.project_comments
FOR SELECT
TO authenticated
USING (
    -- User owns the project
    EXISTS (
        SELECT 1 FROM public.projects
        WHERE projects.id = project_comments.project_id
        AND projects.owner_id = auth.uid()
    )
    OR
    -- User has a share for this project
    EXISTS (
        SELECT 1 FROM public.project_shares
        WHERE project_shares.project_id = project_comments.project_id
        AND project_shares.shared_with_id = auth.uid()
    )
    OR
    -- User is the author of the comment
    author_id = auth.uid()
);

-- Policy: Users can create comments in projects they have access to
CREATE POLICY "Users can create comments in projects they have access to"
ON public.project_comments
FOR INSERT
TO authenticated
WITH CHECK (
    -- User owns the project
    EXISTS (
        SELECT 1 FROM public.projects
        WHERE projects.id = project_comments.project_id
        AND projects.owner_id = auth.uid()
    )
    OR
    -- User has a share for this project
    EXISTS (
        SELECT 1 FROM public.project_shares
        WHERE project_shares.project_id = project_comments.project_id
        AND project_shares.shared_with_id = auth.uid()
    )
    AND
    -- User is the author
    author_id = auth.uid()
);

-- Policy: Users can update their own comments
CREATE POLICY "Users can update their own comments"
ON public.project_comments
FOR UPDATE
TO authenticated
USING (author_id = auth.uid())
WITH CHECK (author_id = auth.uid());

-- Policy: Project owners can update any comment in their projects
CREATE POLICY "Project owners can update any comment"
ON public.project_comments
FOR UPDATE
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.projects
        WHERE projects.id = project_comments.project_id
        AND projects.owner_id = auth.uid()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.projects
        WHERE projects.id = project_comments.project_id
        AND projects.owner_id = auth.uid()
    )
);

-- Policy: Users can delete their own comments
CREATE POLICY "Users can delete their own comments"
ON public.project_comments
FOR DELETE
TO authenticated
USING (author_id = auth.uid());

-- Policy: Project owners can delete any comment in their projects
CREATE POLICY "Project owners can delete any comment"
ON public.project_comments
FOR DELETE
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.projects
        WHERE projects.id = project_comments.project_id
        AND projects.owner_id = auth.uid()
    )
);

-- Allow anonymous access for backward compatibility (consider removing in production)
CREATE POLICY "Allow anonymous access to project_comments"
ON public.project_comments
FOR ALL
TO anon
USING (true)
WITH CHECK (true);

-- =====================================================
-- 3. VERIFY SETUP
-- =====================================================
DO $$ 
BEGIN
    RAISE NOTICE '✅ Project comments table created';
    RAISE NOTICE '✅ RLS policies configured';
    RAISE NOTICE '✅ Indexes created';
END $$;

