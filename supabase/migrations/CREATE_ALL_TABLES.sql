-- =====================================================
-- CREATE ALL TABLES - Complete Database Setup
-- Run this in Supabase Dashboard SQL Editor
-- This creates ALL tables needed for the application
-- =====================================================

-- =====================================================
-- 1. TRANSACTIONS TABLE (Core)
-- =====================================================
CREATE TABLE IF NOT EXISTS public.transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    description TEXT NOT NULL,
    category TEXT NOT NULL,
    amount DECIMAL(15, 2) NOT NULL CHECK (amount > 0),
    type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_transactions_type ON public.transactions(type);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON public.transactions(date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_category ON public.transactions(category);
CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON public.transactions(user_id);

-- =====================================================
-- 2. BUDGETS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS public.budgets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category TEXT NOT NULL,
    amount DECIMAL(15, 2) NOT NULL CHECK (amount > 0),
    period_type TEXT NOT NULL CHECK (period_type IN ('monthly', 'yearly')),
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    alert_threshold DECIMAL(5, 2) DEFAULT 80.0 CHECK (alert_threshold >= 0 AND alert_threshold <= 100),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    CONSTRAINT valid_period CHECK (period_end > period_start)
);

-- Enable RLS
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_budgets_category ON public.budgets(category);
CREATE INDEX IF NOT EXISTS idx_budgets_period ON public.budgets(period_start, period_end);
CREATE INDEX IF NOT EXISTS idx_budgets_period_type ON public.budgets(period_type);
CREATE INDEX IF NOT EXISTS idx_budgets_user_id ON public.budgets(user_id);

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
-- 3. USER_PROFILES TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS public.user_profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    handle TEXT UNIQUE NOT NULL,
    display_name TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    CONSTRAINT handle_format CHECK (handle ~ '^[a-z0-9_]{3,20}$')
);

-- Enable RLS
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

-- Create index
CREATE INDEX IF NOT EXISTS idx_user_profiles_handle ON public.user_profiles(handle);

-- =====================================================
-- 4. BUDGET_SHARES TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS public.budget_shares (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    budget_id UUID NOT NULL REFERENCES public.budgets(id) ON DELETE CASCADE,
    owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    shared_with_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    permission TEXT NOT NULL DEFAULT 'view' CHECK (permission IN ('view', 'edit')),
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(budget_id, shared_with_id)
);

-- Enable RLS
ALTER TABLE public.budget_shares ENABLE ROW LEVEL SECURITY;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_budget_shares_budget ON public.budget_shares(budget_id);
CREATE INDEX IF NOT EXISTS idx_budget_shares_shared_with ON public.budget_shares(shared_with_id);
CREATE INDEX IF NOT EXISTS idx_budget_shares_owner ON public.budget_shares(owner_id);

-- =====================================================
-- 5. RLS POLICIES FOR TRANSACTIONS
-- =====================================================

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Allow all operations on transactions" ON public.transactions;
DROP POLICY IF EXISTS "Authenticated users can manage transactions" ON public.transactions;
DROP POLICY IF EXISTS "Users can view their own transactions" ON public.transactions;
DROP POLICY IF EXISTS "Users can view transactions from shared budgets" ON public.transactions;
DROP POLICY IF EXISTS "Users can insert their own transactions" ON public.transactions;
DROP POLICY IF EXISTS "Users can update their own transactions" ON public.transactions;
DROP POLICY IF EXISTS "Users can delete their own transactions" ON public.transactions;
DROP POLICY IF EXISTS "Allow anonymous access to transactions" ON public.transactions;

-- Create policies
CREATE POLICY "Users can view their own transactions"
ON public.transactions
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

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

CREATE POLICY "Users can insert their own transactions"
ON public.transactions
FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own transactions"
ON public.transactions
FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete their own transactions"
ON public.transactions
FOR DELETE
TO authenticated
USING (user_id = auth.uid());

-- Allow anonymous access for backward compatibility
CREATE POLICY "Allow anonymous access to transactions"
ON public.transactions
FOR ALL
TO anon
USING (true)
WITH CHECK (true);

-- =====================================================
-- 6. RLS POLICIES FOR BUDGETS
-- =====================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Allow all operations on budgets" ON public.budgets;
DROP POLICY IF EXISTS "Authenticated users can manage budgets" ON public.budgets;
DROP POLICY IF EXISTS "Users can view their own budgets" ON public.budgets;
DROP POLICY IF EXISTS "Users can create their own budgets" ON public.budgets;
DROP POLICY IF EXISTS "Users can update their own budgets" ON public.budgets;
DROP POLICY IF EXISTS "Users can delete their own budgets" ON public.budgets;
DROP POLICY IF EXISTS "Allow anonymous access to budgets" ON public.budgets;

-- Create policies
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

CREATE POLICY "Users can create their own budgets"
ON public.budgets
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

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

CREATE POLICY "Users can delete their own budgets"
ON public.budgets
FOR DELETE
TO authenticated
USING (user_id = auth.uid());

-- Allow anonymous access for backward compatibility
CREATE POLICY "Allow anonymous access to budgets"
ON public.budgets
FOR ALL
TO anon
USING (true)
WITH CHECK (true);

-- =====================================================
-- 7. RLS POLICIES FOR USER_PROFILES
-- =====================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view all profiles" ON public.user_profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.user_profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.user_profiles;
DROP POLICY IF EXISTS "Allow anonymous access to user_profiles" ON public.user_profiles;

-- Create policies
CREATE POLICY "Users can view all profiles"
ON public.user_profiles
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Users can update their own profile"
ON public.user_profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can insert their own profile"
ON public.user_profiles
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = id);

-- Allow anonymous access
CREATE POLICY "Allow anonymous access to user_profiles"
ON public.user_profiles
FOR SELECT
TO anon
USING (true);

-- =====================================================
-- 8. RLS POLICIES FOR BUDGET_SHARES
-- =====================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view shares they own or are shared with" ON public.budget_shares;
DROP POLICY IF EXISTS "Budget owners can create shares" ON public.budget_shares;
DROP POLICY IF EXISTS "Budget owners can delete shares" ON public.budget_shares;
DROP POLICY IF EXISTS "Allow anonymous access to budget_shares" ON public.budget_shares;

-- Create policies
CREATE POLICY "Users can view shares they own or are shared with"
ON public.budget_shares
FOR SELECT
TO authenticated
USING (auth.uid() = owner_id OR auth.uid() = shared_with_id);

CREATE POLICY "Budget owners can create shares"
ON public.budget_shares
FOR INSERT
TO authenticated
WITH CHECK (
    auth.uid() = owner_id AND
    EXISTS (SELECT 1 FROM public.budgets WHERE id = budget_id AND user_id = auth.uid())
);

CREATE POLICY "Budget owners can delete shares"
ON public.budget_shares
FOR DELETE
TO authenticated
USING (auth.uid() = owner_id);

-- Allow anonymous access
CREATE POLICY "Allow anonymous access to budget_shares"
ON public.budget_shares
FOR ALL
TO anon
USING (true)
WITH CHECK (true);

-- =====================================================
-- 9. AUTO PROFILE CREATION FUNCTION
-- =====================================================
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

-- Create trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =====================================================
-- 10. HELPER FUNCTION FOR SHARED TRANSACTIONS
-- =====================================================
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
-- VERIFICATION
-- =====================================================
DO $$
BEGIN
    RAISE NOTICE '✅ All tables created successfully!';
    RAISE NOTICE '📊 Tables created:';
    RAISE NOTICE '   - transactions';
    RAISE NOTICE '   - budgets';
    RAISE NOTICE '   - user_profiles';
    RAISE NOTICE '   - budget_shares';
    RAISE NOTICE '🔒 RLS policies configured';
    RAISE NOTICE '⚙️  Triggers and functions created';
END $$;

