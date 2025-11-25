-- =====================================================
-- Add Projects Feature
-- This migration adds projects that can contain budgets and transactions
-- Users can share entire projects with other users
-- =====================================================

-- =====================================================
-- 1. CREATE PROJECTS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS public.projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    description TEXT,
    owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_projects_owner_id ON public.projects(owner_id);
CREATE INDEX IF NOT EXISTS idx_projects_name ON public.projects(name);

-- Add updated_at trigger
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_projects_updated_at') THEN
        CREATE TRIGGER update_projects_updated_at BEFORE UPDATE ON public.projects
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

-- =====================================================
-- 2. CREATE PROJECT_SHARES TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS public.project_shares (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    shared_with_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    permission TEXT NOT NULL DEFAULT 'view' CHECK (permission IN ('view', 'edit')),
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(project_id, shared_with_id)
);

-- Enable RLS
ALTER TABLE public.project_shares ENABLE ROW LEVEL SECURITY;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_project_shares_project ON public.project_shares(project_id);
CREATE INDEX IF NOT EXISTS idx_project_shares_shared_with ON public.project_shares(shared_with_id);
CREATE INDEX IF NOT EXISTS idx_project_shares_owner ON public.project_shares(owner_id);

-- =====================================================
-- 3. ADD PROJECT_ID TO BUDGETS TABLE
-- =====================================================
ALTER TABLE public.budgets ADD COLUMN IF NOT EXISTS project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_budgets_project_id ON public.budgets(project_id);

-- =====================================================
-- 4. ADD PROJECT_ID TO TRANSACTIONS TABLE
-- =====================================================
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_transactions_project_id ON public.transactions(project_id);

-- =====================================================
-- 5. RLS POLICIES FOR PROJECTS
-- =====================================================

-- Policy: Users can view projects they own or are shared with
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public'
        AND tablename = 'projects'
        AND policyname = 'Users can view projects they own or are shared with'
    ) THEN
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
    END IF;
END $$;

-- Policy: Users can create their own projects
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public'
        AND tablename = 'projects'
        AND policyname = 'Users can create their own projects'
    ) THEN
        CREATE POLICY "Users can create their own projects"
        ON public.projects
        FOR INSERT
        TO authenticated
        WITH CHECK (auth.uid() = owner_id);
    END IF;
END $$;

-- Policy: Users can update their own projects
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public'
        AND tablename = 'projects'
        AND policyname = 'Users can update their own projects'
    ) THEN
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
    END IF;
END $$;

-- Policy: Users can delete their own projects
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public'
        AND tablename = 'projects'
        AND policyname = 'Users can delete their own projects'
    ) THEN
        CREATE POLICY "Users can delete their own projects"
        ON public.projects
        FOR DELETE
        TO authenticated
        USING (owner_id = auth.uid());
    END IF;
END $$;

-- =====================================================
-- 6. RLS POLICIES FOR PROJECT_SHARES
-- =====================================================

-- Policy: Users can view shares they own or are shared with
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public'
        AND tablename = 'project_shares'
        AND policyname = 'Users can view shares they own or are shared with'
    ) THEN
        CREATE POLICY "Users can view shares they own or are shared with"
        ON public.project_shares
        FOR SELECT
        TO authenticated
        USING (auth.uid() = owner_id OR auth.uid() = shared_with_id);
    END IF;
END $$;

-- Policy: Project owners can create shares
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public'
        AND tablename = 'project_shares'
        AND policyname = 'Project owners can create shares'
    ) THEN
        CREATE POLICY "Project owners can create shares"
        ON public.project_shares
        FOR INSERT
        TO authenticated
        WITH CHECK (
            auth.uid() = owner_id AND
            EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND owner_id = auth.uid())
        );
    END IF;
END $$;

-- Policy: Project owners can delete shares
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public'
        AND tablename = 'project_shares'
        AND policyname = 'Project owners can delete shares'
    ) THEN
        CREATE POLICY "Project owners can delete shares"
        ON public.project_shares
        FOR DELETE
        TO authenticated
        USING (auth.uid() = owner_id);
    END IF;
END $$;

-- =====================================================
-- 7. UPDATE BUDGETS RLS POLICIES FOR PROJECT ACCESS
-- =====================================================

-- Update: Users can view budgets in projects they have access to
DO $$ BEGIN
    DROP POLICY IF EXISTS "Users can view their own budgets" ON public.budgets;
    
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public'
        AND tablename = 'budgets'
        AND policyname = 'Users can view budgets they own or in shared projects'
    ) THEN
        CREATE POLICY "Users can view budgets they own or in shared projects"
        ON public.budgets
        FOR SELECT
        TO authenticated
        USING (
            user_id = auth.uid() OR
            EXISTS (
                SELECT 1 FROM public.budget_shares
                WHERE budget_shares.budget_id = budgets.id
                AND budget_shares.shared_with_id = auth.uid()
            ) OR
            (
                project_id IS NOT NULL AND
                EXISTS (
                    SELECT 1 FROM public.project_shares
                    WHERE project_shares.project_id = budgets.project_id
                    AND project_shares.shared_with_id = auth.uid()
                )
            )
        );
    END IF;
END $$;

-- =====================================================
-- 8. UPDATE TRANSACTIONS RLS POLICIES FOR PROJECT ACCESS
-- =====================================================

-- Update: Users can view transactions in projects they have access to
DO $$ BEGIN
    DROP POLICY IF EXISTS "Users can view their own transactions" ON public.transactions;
    
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public'
        AND tablename = 'transactions'
        AND policyname = 'Users can view their own transactions or in shared projects'
    ) THEN
        CREATE POLICY "Users can view their own transactions or in shared projects"
        ON public.transactions
        FOR SELECT
        TO authenticated
        USING (
            user_id = auth.uid() OR
            EXISTS (
                SELECT 1 FROM public.budget_shares bs
                INNER JOIN public.budgets b ON bs.budget_id = b.id
                WHERE bs.shared_with_id = auth.uid()
                AND transactions.category = b.category
                AND transactions.date >= b.period_start
                AND transactions.date <= b.period_end
                AND transactions.type = 'expense'
            ) OR
            (
                project_id IS NOT NULL AND
                EXISTS (
                    SELECT 1 FROM public.project_shares
                    WHERE project_shares.project_id = transactions.project_id
                    AND project_shares.shared_with_id = auth.uid()
                )
            )
        );
    END IF;
END $$;

-- =====================================================
-- VERIFICATION
-- =====================================================
DO $$
BEGIN
    RAISE NOTICE '✅ Projects feature migration completed!';
    RAISE NOTICE '📊 New tables: projects, project_shares';
    RAISE NOTICE '📝 Updated tables: budgets (added project_id), transactions (added project_id)';
    RAISE NOTICE '🔒 RLS policies updated for project-based access';
END $$;

