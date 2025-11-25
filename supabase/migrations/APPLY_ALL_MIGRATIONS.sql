-- =====================================================
-- COMBINED MIGRATION FILE
-- Apply all new migrations in order
-- Run this in your Supabase Dashboard SQL Editor
-- =====================================================

-- =====================================================
-- Migration 1: Add Budgets Table
-- =====================================================
-- Create budgets table
CREATE TABLE IF NOT EXISTS public.budgets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category TEXT NOT NULL,
    amount DECIMAL(15, 2) NOT NULL CHECK (amount > 0),
    period_type TEXT NOT NULL CHECK (period_type IN ('monthly', 'yearly')),
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    alert_threshold DECIMAL(5, 2) DEFAULT 80.0 CHECK (alert_threshold >= 0 AND alert_threshold <= 100),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    CONSTRAINT valid_period CHECK (period_end > period_start)
);

-- Enable RLS
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;

-- Create policy to allow public access (for now, since no auth is mentioned)
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'budgets' 
        AND policyname = 'Allow all operations on budgets'
    ) THEN
        CREATE POLICY "Allow all operations on budgets"
        ON public.budgets
        FOR ALL
        TO anon, authenticated
        USING (true)
        WITH CHECK (true);
    END IF;
END $$;

-- Create indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_budgets_category ON public.budgets(category);
CREATE INDEX IF NOT EXISTS idx_budgets_period ON public.budgets(period_start, period_end);
CREATE INDEX IF NOT EXISTS idx_budgets_period_type ON public.budgets(period_type);

-- Add updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_budgets_updated_at ON public.budgets;
CREATE TRIGGER update_budgets_updated_at BEFORE UPDATE ON public.budgets
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- Migration 2: User Profiles and Budget Sharing
-- =====================================================
-- Create user_profiles table for unique handles
CREATE TABLE IF NOT EXISTS public.user_profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    handle TEXT UNIQUE NOT NULL,
    display_name TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    CONSTRAINT handle_format CHECK (handle ~ '^[a-z0-9_]{3,20}$')
);

-- Create index for handle lookups
CREATE INDEX IF NOT EXISTS idx_user_profiles_handle ON public.user_profiles(handle);

-- Create budget_shares table for sharing budgets between users
CREATE TABLE IF NOT EXISTS public.budget_shares (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    budget_id UUID NOT NULL REFERENCES public.budgets(id) ON DELETE CASCADE,
    owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    shared_with_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    permission TEXT NOT NULL DEFAULT 'view' CHECK (permission IN ('view', 'edit')),
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(budget_id, shared_with_id)
);

-- Create index for efficient lookups
CREATE INDEX IF NOT EXISTS idx_budget_shares_budget ON public.budget_shares(budget_id);
CREATE INDEX IF NOT EXISTS idx_budget_shares_shared_with ON public.budget_shares(shared_with_id);
CREATE INDEX IF NOT EXISTS idx_budget_shares_owner ON public.budget_shares(owner_id);

-- Add user_id to budgets table for ownership
ALTER TABLE public.budgets ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_budgets_user_id ON public.budgets(user_id);

-- Add user_id to transactions table for ownership
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON public.transactions(user_id);

-- Enable RLS
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budget_shares ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Allow all operations on budgets" ON public.budgets;
DROP POLICY IF EXISTS "Allow all operations on transactions" ON public.transactions;
DROP POLICY IF EXISTS "Authenticated users can manage transactions" ON public.transactions;
DROP POLICY IF EXISTS "Authenticated users can manage budgets" ON public.budgets;
DROP POLICY IF EXISTS "Allow anonymous access to transactions" ON public.transactions;
DROP POLICY IF EXISTS "Allow anonymous access to budgets" ON public.budgets;

-- RLS Policies for user_profiles
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'user_profiles' 
        AND policyname = 'Users can view all profiles'
    ) THEN
        CREATE POLICY "Users can view all profiles"
        ON public.user_profiles
        FOR SELECT
        TO authenticated
        USING (true);
    END IF;
END $$;

DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'user_profiles' 
        AND policyname = 'Users can update their own profile'
    ) THEN
        CREATE POLICY "Users can update their own profile"
        ON public.user_profiles
        FOR UPDATE
        TO authenticated
        USING (auth.uid() = id)
        WITH CHECK (auth.uid() = id);
    END IF;
END $$;

DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'user_profiles' 
        AND policyname = 'Users can insert their own profile'
    ) THEN
        CREATE POLICY "Users can insert their own profile"
        ON public.user_profiles
        FOR INSERT
        TO authenticated
        WITH CHECK (auth.uid() = id);
    END IF;
END $$;

-- RLS Policies for budget_shares
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'budget_shares' 
        AND policyname = 'Users can view shares they own or are shared with'
    ) THEN
        CREATE POLICY "Users can view shares they own or are shared with"
        ON public.budget_shares
        FOR SELECT
        TO authenticated
        USING (auth.uid() = owner_id OR auth.uid() = shared_with_id);
    END IF;
END $$;

DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'budget_shares' 
        AND policyname = 'Budget owners can create shares'
    ) THEN
        CREATE POLICY "Budget owners can create shares"
        ON public.budget_shares
        FOR INSERT
        TO authenticated
        WITH CHECK (
            auth.uid() = owner_id AND
            EXISTS (SELECT 1 FROM public.budgets WHERE id = budget_id AND user_id = auth.uid())
        );
    END IF;
END $$;

DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'budget_shares' 
        AND policyname = 'Budget owners can delete shares'
    ) THEN
        CREATE POLICY "Budget owners can delete shares"
        ON public.budget_shares
        FOR DELETE
        TO authenticated
        USING (auth.uid() = owner_id);
    END IF;
END $$;

-- Update budgets RLS to include shared access
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'budgets' 
        AND policyname = 'Users can view their own budgets'
    ) THEN
        CREATE POLICY "Users can view their own budgets"
        ON public.budgets
        FOR SELECT
        TO authenticated
        USING (
            user_id = auth.uid() OR
            EXISTS (
                SELECT 1 FROM public.budget_shares
                WHERE budget_shares.budget_id = budgets.id
                AND budget_shares.shared_with_id = auth.uid()
            )
        );
    END IF;
END $$;

DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'budgets' 
        AND policyname = 'Users can create their own budgets'
    ) THEN
        CREATE POLICY "Users can create their own budgets"
        ON public.budgets
        FOR INSERT
        TO authenticated
        WITH CHECK (auth.uid() = user_id);
    END IF;
END $$;

DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'budgets' 
        AND policyname = 'Users can update their own budgets'
    ) THEN
        CREATE POLICY "Users can update their own budgets"
        ON public.budgets
        FOR UPDATE
        TO authenticated
        USING (
            user_id = auth.uid() OR
            EXISTS (
                SELECT 1 FROM public.budget_shares
                WHERE budget_shares.budget_id = budgets.id
                AND budget_shares.shared_with_id = auth.uid()
                AND budget_shares.permission = 'edit'
            )
        )
        WITH CHECK (
            user_id = auth.uid() OR
            EXISTS (
                SELECT 1 FROM public.budget_shares
                WHERE budget_shares.budget_id = budgets.id
                AND budget_shares.shared_with_id = auth.uid()
                AND budget_shares.permission = 'edit'
            )
        );
    END IF;
END $$;

DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'budgets' 
        AND policyname = 'Users can delete their own budgets'
    ) THEN
        CREATE POLICY "Users can delete their own budgets"
        ON public.budgets
        FOR DELETE
        TO authenticated
        USING (user_id = auth.uid());
    END IF;
END $$;

-- Function to automatically create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    base_handle TEXT;
    handle_suffix INTEGER := 0;
    final_handle TEXT;
BEGIN
    -- Generate handle from email (before @) or use user id
    base_handle := lower(regexp_replace(split_part(NEW.email, '@', 1), '[^a-z0-9_]', '_', 'g'));
    
    -- Ensure handle is valid length
    IF length(base_handle) < 3 THEN
        base_handle := 'user_' || substr(NEW.id::text, 1, 8);
    ELSIF length(base_handle) > 20 THEN
        base_handle := substr(base_handle, 1, 20);
    END IF;
    
    -- Find unique handle
    final_handle := base_handle;
    WHILE EXISTS (SELECT 1 FROM public.user_profiles WHERE handle = final_handle) LOOP
        handle_suffix := handle_suffix + 1;
        final_handle := base_handle || '_' || handle_suffix::text;
        IF length(final_handle) > 20 THEN
            final_handle := 'user_' || substr(NEW.id::text, 1, 12) || '_' || handle_suffix::text;
        END IF;
    END LOOP;
    
    INSERT INTO public.user_profiles (id, handle, display_name)
    VALUES (NEW.id, final_handle, COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)))
    ON CONFLICT (id) DO NOTHING;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create profile on user signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Allow anonymous access for backward compatibility (remove in production)
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'user_profiles' 
        AND policyname = 'Allow anonymous access to user_profiles'
    ) THEN
        CREATE POLICY "Allow anonymous access to user_profiles"
        ON public.user_profiles
        FOR SELECT
        TO anon
        USING (true);
    END IF;
END $$;

DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'budget_shares' 
        AND policyname = 'Allow anonymous access to budget_shares'
    ) THEN
        CREATE POLICY "Allow anonymous access to budget_shares"
        ON public.budget_shares
        FOR ALL
        TO anon
        USING (true)
        WITH CHECK (true);
    END IF;
END $$;

-- =====================================================
-- Migration 3: Shared Transactions
-- =====================================================
-- Policy: Users can view their own transactions
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'transactions' 
        AND policyname = 'Users can view their own transactions'
    ) THEN
        CREATE POLICY "Users can view their own transactions"
        ON public.transactions
        FOR SELECT
        TO authenticated
        USING (user_id = auth.uid());
    END IF;
END $$;

-- Policy: Users can view transactions from shared budgets
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'transactions' 
        AND policyname = 'Users can view transactions from shared budgets'
    ) THEN
        CREATE POLICY "Users can view transactions from shared budgets"
        ON public.transactions
        FOR SELECT
        TO authenticated
        USING (
            transactions.type = 'expense' AND
            EXISTS (
                SELECT 1 FROM public.budget_shares bs
                INNER JOIN public.budgets b ON bs.budget_id = b.id
                WHERE bs.shared_with_id = auth.uid()
                AND b.category = transactions.category
                AND transactions.date >= b.period_start
                AND transactions.date <= b.period_end
            )
        );
    END IF;
END $$;

-- Policy: Users can insert their own transactions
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
    END IF;
END $$;

-- Policy: Users can update their own transactions
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'transactions' 
        AND policyname = 'Users can update their own transactions'
    ) THEN
        CREATE POLICY "Users can update their own transactions"
        ON public.transactions
        FOR UPDATE
        TO authenticated
        USING (user_id = auth.uid())
        WITH CHECK (user_id = auth.uid());
    END IF;
END $$;

-- Policy: Users can delete their own transactions
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'transactions' 
        AND policyname = 'Users can delete their own transactions'
    ) THEN
        CREATE POLICY "Users can delete their own transactions"
        ON public.transactions
        FOR DELETE
        TO authenticated
        USING (user_id = auth.uid());
    END IF;
END $$;

-- Allow anonymous access for backward compatibility (remove in production)
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'transactions' 
        AND policyname = 'Allow anonymous access to transactions'
    ) THEN
        CREATE POLICY "Allow anonymous access to transactions"
        ON public.transactions
        FOR ALL
        TO anon
        USING (true)
        WITH CHECK (true);
    END IF;
END $$;

-- Create a function to check if a transaction is shared
CREATE OR REPLACE FUNCTION public.is_transaction_shared(transaction_id UUID, user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.transactions t
        INNER JOIN public.budget_shares bs ON bs.shared_with_id = user_id
        INNER JOIN public.budgets b ON bs.budget_id = b.id
        WHERE t.id = transaction_id
        AND t.category = b.category
        AND t.date >= b.period_start
        AND t.date <= b.period_end
        AND t.type = 'expense'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- Migration Complete!
-- =====================================================
-- All migrations have been applied successfully.
-- You can now use:
-- - Budget creation and sharing
-- - User profiles with unique handles
-- - Shared transactions viewing

