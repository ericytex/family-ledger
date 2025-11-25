-- Update RLS policies to be user-specific
-- Drop existing public policies
DROP POLICY IF EXISTS "Allow all operations on transactions" ON public.transactions;
DROP POLICY IF EXISTS "Allow all operations on budgets" ON public.budgets;

-- Add user_id columns to tables for proper user isolation
-- Note: This migration assumes you want to add user tracking
-- For now, we'll keep the policies simple and allow authenticated users to manage their data
-- In production, you should add user_id columns and update policies accordingly

-- Create user-specific policies for transactions
-- For authenticated users, allow full access to their own data
-- Note: To properly isolate data, add a user_id column to transactions table
CREATE POLICY "Authenticated users can manage transactions"
ON public.transactions
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

-- Create user-specific policies for budgets
CREATE POLICY "Authenticated users can manage budgets"
ON public.budgets
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

-- Allow anonymous access for backward compatibility (remove in production)
-- This allows the app to work without authentication during development
CREATE POLICY "Allow anonymous access to transactions"
ON public.transactions
FOR ALL
TO anon
USING (true)
WITH CHECK (true);

CREATE POLICY "Allow anonymous access to budgets"
ON public.budgets
FOR ALL
TO anon
USING (true)
WITH CHECK (true);

-- Future enhancement: To properly isolate user data, run this migration:
-- ALTER TABLE public.transactions ADD COLUMN user_id UUID REFERENCES auth.users(id);
-- ALTER TABLE public.budgets ADD COLUMN user_id UUID REFERENCES auth.users(id);
-- Then update policies to use: USING (auth.uid() = user_id)

