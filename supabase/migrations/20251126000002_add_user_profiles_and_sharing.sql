-- Create user profiles table with unique handles
CREATE TABLE IF NOT EXISTS public.user_profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    handle TEXT UNIQUE NOT NULL,
    display_name TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    CONSTRAINT handle_format CHECK (handle ~ '^[a-z0-9_]{3,20}$')
);

-- Create budget sharing table
CREATE TABLE IF NOT EXISTS public.budget_shares (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    budget_id UUID NOT NULL REFERENCES public.budgets(id) ON DELETE CASCADE,
    owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    shared_with_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    permission TEXT NOT NULL DEFAULT 'view' CHECK (permission IN ('view')),
    created_at TIMESTAMPTZ DEFAULT now(),
    CONSTRAINT unique_share UNIQUE (budget_id, shared_with_id),
    CONSTRAINT no_self_share CHECK (owner_id != shared_with_id)
);

-- Add user_id columns to existing tables for proper ownership
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.budgets ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_user_profiles_handle ON public.user_profiles(handle);
CREATE INDEX IF NOT EXISTS idx_budget_shares_budget ON public.budget_shares(budget_id);
CREATE INDEX IF NOT EXISTS idx_budget_shares_shared_with ON public.budget_shares(shared_with_id);
CREATE INDEX IF NOT EXISTS idx_budget_shares_owner ON public.budget_shares(owner_id);
CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON public.transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_budgets_user_id ON public.budgets(user_id);

-- Enable RLS
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budget_shares ENABLE ROW LEVEL SECURITY;

-- User profiles policies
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

-- Budget shares policies
CREATE POLICY "Users can view shares they own or are shared with"
ON public.budget_shares
FOR SELECT
TO authenticated
USING (
    owner_id = auth.uid() OR 
    shared_with_id = auth.uid()
);

CREATE POLICY "Users can create shares for their own budgets"
ON public.budget_shares
FOR INSERT
TO authenticated
WITH CHECK (
    owner_id = auth.uid() AND
    EXISTS (
        SELECT 1 FROM public.budgets 
        WHERE id = budget_id AND user_id = auth.uid()
    )
);

CREATE POLICY "Users can delete shares they own"
ON public.budget_shares
FOR DELETE
TO authenticated
USING (owner_id = auth.uid());

-- Update transactions RLS to use user_id
DROP POLICY IF EXISTS "Authenticated users can manage transactions" ON public.transactions;
DROP POLICY IF EXISTS "Allow anonymous access to transactions" ON public.transactions;

CREATE POLICY "Users can manage their own transactions"
ON public.transactions
FOR ALL
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- Update budgets RLS to use user_id and shared access
DROP POLICY IF EXISTS "Authenticated users can manage budgets" ON public.budgets;
DROP POLICY IF EXISTS "Allow anonymous access to budgets" ON public.budgets;

CREATE POLICY "Users can manage their own budgets"
ON public.budgets
FOR ALL
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can view shared budgets"
ON public.budgets
FOR SELECT
TO authenticated
USING (
    user_id = auth.uid() OR
    EXISTS (
        SELECT 1 FROM public.budget_shares
        WHERE budget_id = budgets.id AND shared_with_id = auth.uid()
    )
);

-- Function to automatically create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.user_profiles (id, handle, display_name)
    VALUES (
        NEW.id,
        'user_' || substr(md5(random()::text), 1, 8),
        COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1))
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create profile on user signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Updated_at trigger for user_profiles
CREATE TRIGGER update_user_profiles_updated_at BEFORE UPDATE ON public.user_profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

