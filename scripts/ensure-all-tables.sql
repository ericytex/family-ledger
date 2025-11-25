-- =====================================================
-- Ensure All Tables Exist - Auto-Create Missing Tables
-- This script checks for tables and creates any that are missing
-- Run this in Supabase Dashboard SQL Editor
-- =====================================================

DO $$
DECLARE
    tables_created INT := 0;
BEGIN
    RAISE NOTICE '🔍 Checking for required tables...';
    
    -- =====================================================
    -- 1. CREATE TRANSACTIONS TABLE (if missing)
    -- =====================================================
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'transactions'
    ) THEN
        RAISE NOTICE '📝 Creating transactions table...';
        
        CREATE TABLE public.transactions (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            date DATE NOT NULL DEFAULT CURRENT_DATE,
            description TEXT NOT NULL,
            category TEXT NOT NULL,
            amount DECIMAL(15, 2) NOT NULL CHECK (amount > 0),
            type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
            user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
            created_at TIMESTAMPTZ DEFAULT now()
        );
        
        ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
        
        CREATE INDEX idx_transactions_type ON public.transactions(type);
        CREATE INDEX idx_transactions_date ON public.transactions(date DESC);
        CREATE INDEX idx_transactions_category ON public.transactions(category);
        CREATE INDEX idx_transactions_user_id ON public.transactions(user_id);
        
        tables_created := tables_created + 1;
        RAISE NOTICE '✅ Created transactions table';
    ELSE
        RAISE NOTICE '✅ transactions table already exists';
        
        -- Ensure user_id column exists
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' 
            AND table_name = 'transactions' 
            AND column_name = 'user_id'
        ) THEN
            RAISE NOTICE '📝 Adding user_id column to transactions...';
            ALTER TABLE public.transactions 
            ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
            CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON public.transactions(user_id);
            RAISE NOTICE '✅ Added user_id column';
        END IF;
    END IF;
    
    -- =====================================================
    -- 2. CREATE BUDGETS TABLE (if missing)
    -- =====================================================
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'budgets'
    ) THEN
        RAISE NOTICE '📝 Creating budgets table...';
        
        CREATE TABLE public.budgets (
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
        
        ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
        
        CREATE INDEX idx_budgets_category ON public.budgets(category);
        CREATE INDEX idx_budgets_period ON public.budgets(period_start, period_end);
        CREATE INDEX idx_budgets_period_type ON public.budgets(period_type);
        CREATE INDEX idx_budgets_user_id ON public.budgets(user_id);
        
        -- Note: Trigger function will be created after DO block
        
        tables_created := tables_created + 1;
        RAISE NOTICE '✅ Created budgets table';
    ELSE
        RAISE NOTICE '✅ budgets table already exists';
        
        -- Ensure user_id column exists
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' 
            AND table_name = 'budgets' 
            AND column_name = 'user_id'
        ) THEN
            RAISE NOTICE '📝 Adding user_id column to budgets...';
            ALTER TABLE public.budgets 
            ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
            CREATE INDEX IF NOT EXISTS idx_budgets_user_id ON public.budgets(user_id);
            RAISE NOTICE '✅ Added user_id column';
        END IF;
    END IF;
    
    -- =====================================================
    -- 3. CREATE USER_PROFILES TABLE (if missing)
    -- =====================================================
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'user_profiles'
    ) THEN
        RAISE NOTICE '📝 Creating user_profiles table...';
        
        CREATE TABLE public.user_profiles (
            id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
            handle TEXT UNIQUE NOT NULL,
            display_name TEXT,
            created_at TIMESTAMPTZ DEFAULT now(),
            updated_at TIMESTAMPTZ DEFAULT now(),
            CONSTRAINT handle_format CHECK (handle ~ '^[a-z0-9_]{3,20}$')
        );
        
        ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
        
        CREATE INDEX idx_user_profiles_handle ON public.user_profiles(handle);
        
        tables_created := tables_created + 1;
        RAISE NOTICE '✅ Created user_profiles table';
    ELSE
        RAISE NOTICE '✅ user_profiles table already exists';
    END IF;
    
    -- =====================================================
    -- 4. CREATE BUDGET_SHARES TABLE (if missing)
    -- =====================================================
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'budget_shares'
    ) THEN
        RAISE NOTICE '📝 Creating budget_shares table...';
        
        CREATE TABLE public.budget_shares (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            budget_id UUID NOT NULL REFERENCES public.budgets(id) ON DELETE CASCADE,
            owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
            shared_with_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
            permission TEXT NOT NULL DEFAULT 'view' CHECK (permission IN ('view', 'edit')),
            created_at TIMESTAMPTZ DEFAULT now(),
            UNIQUE(budget_id, shared_with_id)
        );
        
        ALTER TABLE public.budget_shares ENABLE ROW LEVEL SECURITY;
        
        CREATE INDEX idx_budget_shares_budget ON public.budget_shares(budget_id);
        CREATE INDEX idx_budget_shares_shared_with ON public.budget_shares(shared_with_id);
        CREATE INDEX idx_budget_shares_owner ON public.budget_shares(owner_id);
        
        tables_created := tables_created + 1;
        RAISE NOTICE '✅ Created budget_shares table';
    ELSE
        RAISE NOTICE '✅ budget_shares table already exists';
    END IF;
    
    -- Note: Auto profile function will be created after DO block
    
    -- =====================================================
    -- 6. ENSURE RLS POLICIES EXIST
    -- =====================================================
    RAISE NOTICE '🔒 Setting up RLS policies...';
    
    -- Transactions policies
    DROP POLICY IF EXISTS "Users can insert their own transactions" ON public.transactions;
    CREATE POLICY "Users can insert their own transactions"
    ON public.transactions
    FOR INSERT
    TO authenticated
    WITH CHECK (user_id = auth.uid());
    
    DROP POLICY IF EXISTS "Users can view their own transactions" ON public.transactions;
    CREATE POLICY "Users can view their own transactions"
    ON public.transactions
    FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());
    
    DROP POLICY IF EXISTS "Allow anonymous access to transactions" ON public.transactions;
    CREATE POLICY "Allow anonymous access to transactions"
    ON public.transactions
    FOR ALL
    TO anon
    USING (true)
    WITH CHECK (true);
    
    -- Budgets policies
    DROP POLICY IF EXISTS "Users can create their own budgets" ON public.budgets;
    CREATE POLICY "Users can create their own budgets"
    ON public.budgets
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);
    
    DROP POLICY IF EXISTS "Users can view their own budgets" ON public.budgets;
    CREATE POLICY "Users can view their own budgets"
    ON public.budgets
    FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());
    
    DROP POLICY IF EXISTS "Allow anonymous access to budgets" ON public.budgets;
    CREATE POLICY "Allow anonymous access to budgets"
    ON public.budgets
    FOR ALL
    TO anon
    USING (true)
    WITH CHECK (true);
    
    -- User profiles policies
    DROP POLICY IF EXISTS "Users can view all profiles" ON public.user_profiles;
    CREATE POLICY "Users can view all profiles"
    ON public.user_profiles
    FOR SELECT
    TO authenticated
    USING (true);
    
    -- Budget shares policies
    DROP POLICY IF EXISTS "Users can view shares they own or are shared with" ON public.budget_shares;
    CREATE POLICY "Users can view shares they own or are shared with"
    ON public.budget_shares
    FOR SELECT
    TO authenticated
    USING (auth.uid() = owner_id OR auth.uid() = shared_with_id);
    
    RAISE NOTICE '✅ RLS policies configured';
    
    -- =====================================================
    -- SUMMARY
    -- =====================================================
    RAISE NOTICE '';
    RAISE NOTICE '========================================';
    RAISE NOTICE '✅ SETUP COMPLETE!';
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Tables created/verified: %', tables_created;
    RAISE NOTICE '';
    RAISE NOTICE 'All required tables are now in place:';
    RAISE NOTICE '  ✅ transactions';
    RAISE NOTICE '  ✅ budgets';
    RAISE NOTICE '  ✅ user_profiles';
    RAISE NOTICE '  ✅ budget_shares';
    RAISE NOTICE '';
    RAISE NOTICE 'You can now use the application!';
    RAISE NOTICE '========================================';
    
END $$;

-- =====================================================
-- CREATE TRIGGER FUNCTION (outside DO block)
-- =====================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger for budgets
DROP TRIGGER IF EXISTS update_budgets_updated_at ON public.budgets;
CREATE TRIGGER update_budgets_updated_at BEFORE UPDATE ON public.budgets
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- CREATE AUTO PROFILE FUNCTION (outside DO block)
-- =====================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    base_handle TEXT;
    handle_suffix INTEGER := 0;
    final_handle TEXT;
BEGIN
    base_handle := lower(regexp_replace(split_part(NEW.email, '@', 1), '[^a-z0-9_]', '_', 'g'));
    
    IF length(base_handle) < 3 THEN
        base_handle := 'user_' || substr(NEW.id::text, 1, 8);
    ELSIF length(base_handle) > 20 THEN
        base_handle := substr(base_handle, 1, 20);
    END IF;
    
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

-- Create trigger for auto profile creation
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Verify tables exist
SELECT 
    table_name,
    CASE 
        WHEN table_name IN ('transactions', 'budgets', 'user_profiles', 'budget_shares') 
        THEN '✅ Required table'
        ELSE '⚠️  Other table'
    END as status
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_type = 'BASE TABLE'
ORDER BY table_name;

