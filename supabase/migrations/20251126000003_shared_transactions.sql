-- Update RLS policies for transactions to allow viewing shared transactions
-- Drop existing transaction policies
DROP POLICY IF EXISTS "Authenticated users can manage transactions" ON public.transactions;
DROP POLICY IF EXISTS "Allow anonymous access to transactions" ON public.transactions;

-- Policy: Users can view their own transactions
CREATE POLICY "Users can view their own transactions"
ON public.transactions
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- Policy: Users can view transactions from shared budgets
-- A transaction is visible if:
-- 1. It matches a budget category that has been shared with the user
-- 2. The transaction date falls within the budget period
-- 3. It's an expense transaction (income is always private)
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

-- Policy: Users can insert their own transactions
CREATE POLICY "Users can insert their own transactions"
ON public.transactions
FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

-- Policy: Users can update their own transactions
CREATE POLICY "Users can update their own transactions"
ON public.transactions
FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- Policy: Users can delete their own transactions
CREATE POLICY "Users can delete their own transactions"
ON public.transactions
FOR DELETE
TO authenticated
USING (user_id = auth.uid());

-- Allow anonymous access for backward compatibility (remove in production)
CREATE POLICY "Allow anonymous access to transactions"
ON public.transactions
FOR ALL
TO anon
USING (true)
WITH CHECK (true);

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

