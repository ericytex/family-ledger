-- Create transactions table
CREATE TABLE IF NOT EXISTS public.transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    description TEXT NOT NULL,
    category TEXT NOT NULL,
    amount DECIMAL(15, 2) NOT NULL CHECK (amount > 0),
    type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- Create policy to allow public access (for now, since no auth is mentioned)
CREATE POLICY "Allow all operations on transactions"
ON public.transactions
FOR ALL
TO anon, authenticated
USING (true)
WITH CHECK (true);

-- Create index for faster queries
CREATE INDEX idx_transactions_type ON public.transactions(type);
CREATE INDEX idx_transactions_date ON public.transactions(date DESC);
CREATE INDEX idx_transactions_category ON public.transactions(category);

-- Seed data
INSERT INTO public.transactions (date, description, category, amount, type) VALUES
(CURRENT_DATE, 'Tithe', 'Tithe & Donations', 860000, 'expense'),
(CURRENT_DATE, 'Jennifer', 'Family Support', 400000, 'expense'),
(CURRENT_DATE, 'School fees', 'Education', 1150000, 'expense'),
(CURRENT_DATE, 'Kahondo', 'Family Support', 1140000, 'expense'),
(CURRENT_DATE, 'Mable tile', 'Home Improvement', 1000000, 'expense'),
(CURRENT_DATE, 'Fuel', 'Transport', 800000, 'expense'),
(CURRENT_DATE, 'Ndyanabo', 'Family Support', 300000, 'expense'),
(CURRENT_DATE, 'Office Loan', 'Loans', 300000, 'expense'),
(CURRENT_DATE, 'Home shopping', 'Household', 1000000, 'expense'),
(CURRENT_DATE, 'Water', 'Utilities', 110000, 'expense'),
(CURRENT_DATE, 'Electricity', 'Utilities', 50000, 'expense'),
(CURRENT_DATE, 'Musawo Reg', 'Health', 120000, 'expense'),
(CURRENT_DATE, 'Ronald Digging', 'Home Services', 35000, 'expense'),
(CURRENT_DATE, 'Fred Rabbit', 'Family Support', 45000, 'expense'),
(CURRENT_DATE, 'Nalongo Washing', 'Home Services', 120000, 'expense'),
(CURRENT_DATE, 'Tracy', 'Family Support', 100000, 'expense'),
(CURRENT_DATE, 'Mum Mbale', 'Family Support', 100000, 'expense'),
(CURRENT_DATE, 'Dembe Loan', 'Loans', 80000, 'expense'),
(CURRENT_DATE, 'Milk', 'Groceries', 200000, 'expense'),
(CURRENT_DATE, 'Water (2)', 'Utilities', 110000, 'expense'),
(CURRENT_DATE, 'Tissue', 'Groceries', 37000, 'expense'),
(CURRENT_DATE, 'Omo', 'Groceries', 37000, 'expense'),
(CURRENT_DATE, 'Jik', 'Cleaning Supplies', 10000, 'expense'),
(CURRENT_DATE, 'Soap', 'Cleaning Supplies', 52000, 'expense'),
(CURRENT_DATE, 'Buto', 'Food & Drinks', 82000, 'expense'),
(CURRENT_DATE, 'Phone Loan', 'Loans', 581568, 'expense'),
(CURRENT_DATE, 'Car Parking', 'Transport', 10000, 'expense');