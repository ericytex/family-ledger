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
CREATE INDEX idx_user_profiles_handle ON public.user_profiles(handle);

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
CREATE INDEX idx_budget_shares_budget ON public.budget_shares(budget_id);
CREATE INDEX idx_budget_shares_shared_with ON public.budget_shares(shared_with_id);
CREATE INDEX idx_budget_shares_owner ON public.budget_shares(owner_id);

-- Add user_id to budgets table for ownership
ALTER TABLE public.budgets ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_budgets_user_id ON public.budgets(user_id);

-- Add user_id to transactions table for ownership
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON public.transactions(user_id);

-- Enable RLS
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budget_shares ENABLE ROW LEVEL SECURITY;

-- RLS Policies for user_profiles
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

-- RLS Policies for budget_shares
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

-- Update budgets RLS to include shared access
DROP POLICY IF EXISTS "Authenticated users can manage budgets" ON public.budgets;
DROP POLICY IF EXISTS "Allow anonymous access to budgets" ON public.budgets;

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
    VALUES (NEW.id, final_handle, COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)));
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create profile on user signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Allow anonymous access for backward compatibility (remove in production)
CREATE POLICY "Allow anonymous access to user_profiles"
ON public.user_profiles
FOR SELECT
TO anon
USING (true);

CREATE POLICY "Allow anonymous access to budget_shares"
ON public.budget_shares
FOR ALL
TO anon
USING (true)
WITH CHECK (true);

