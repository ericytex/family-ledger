-- =====================================================
-- Seed Data for ewatyeks Account
-- Run this in Supabase Dashboard SQL Editor
-- =====================================================

-- First, find the user ID (replace with actual user email or handle)
-- Option 1: Find by email
DO $$
DECLARE
    user_id_var UUID;
    today_date DATE := CURRENT_DATE;
    inserted_count INT := 0;
BEGIN
    -- Find user by email (looking for ewatyeks)
    SELECT id INTO user_id_var
    FROM auth.users
    WHERE email LIKE '%ewatyeks%' OR email = 'ewatyeks@%'
    LIMIT 1;

    -- If not found by email, try by handle
    IF user_id_var IS NULL THEN
        SELECT id INTO user_id_var
        FROM public.user_profiles
        WHERE handle = 'ewatyeks' OR handle LIKE '%ewatyeks%' OR display_name LIKE '%ewatyeks%'
        LIMIT 1;
    END IF;

    IF user_id_var IS NULL THEN
        RAISE EXCEPTION 'User account "ewatyeks" not found. Please make sure the user has signed up first.';
    END IF;

    RAISE NOTICE 'Found user ID: %', user_id_var;
    RAISE NOTICE 'Inserting transactions for date: %', today_date;

    -- Insert transactions
    INSERT INTO public.transactions (user_id, date, description, category, amount, type) VALUES
        (user_id_var, today_date, 'Tithe', 'Tithe & Donations', 860000, 'expense'),
        (user_id_var, today_date, 'Jennifer', 'Family Support', 400000, 'expense'),
        (user_id_var, today_date, 'School fees', 'Education', 1150000, 'expense'),
        (user_id_var, today_date, 'Kahondo', 'Family Support', 1140000, 'expense'),
        (user_id_var, today_date, 'Mable tile', 'Home Improvement', 1000000, 'expense'),
        (user_id_var, today_date, 'Fuel', 'Transport', 800000, 'expense'),
        (user_id_var, today_date, 'Ndyanabo', 'Family Support', 300000, 'expense'),
        (user_id_var, today_date, 'Office Loan', 'Loans', 300000, 'expense'),
        (user_id_var, today_date, 'Home shopping', 'Household', 1000000, 'expense'),
        (user_id_var, today_date, 'Water', 'Utilities', 110000, 'expense'),
        (user_id_var, today_date, 'Electricity', 'Utilities', 50000, 'expense'),
        (user_id_var, today_date, 'Musawo Reg', 'Health', 120000, 'expense'),
        (user_id_var, today_date, 'Ronald Digging', 'Home Services', 35000, 'expense'),
        (user_id_var, today_date, 'Fred Rabbit', 'Family Support', 45000, 'expense'),
        (user_id_var, today_date, 'Nalongo Washing', 'Home Services', 120000, 'expense'),
        (user_id_var, today_date, 'Tracy', 'Family Support', 100000, 'expense'),
        (user_id_var, today_date, 'Mum Mbale', 'Family Support', 100000, 'expense'),
        (user_id_var, today_date, 'Dembe Loan', 'Loans', 80000, 'expense'),
        (user_id_var, today_date, 'Milk', 'Groceries', 200000, 'expense'),
        (user_id_var, today_date, 'Water', 'Utilities', 110000, 'expense'),
        (user_id_var, today_date, 'Tissue', 'Groceries', 37000, 'expense'),
        (user_id_var, today_date, 'Omo', 'Groceries', 37000, 'expense'),
        (user_id_var, today_date, 'Jik', 'Cleaning Supplies', 10000, 'expense'),
        (user_id_var, today_date, 'Soap', 'Cleaning Supplies', 52000, 'expense'),
        (user_id_var, today_date, 'Buto', 'Food & Drinks', 82000, 'expense'),
        (user_id_var, today_date, 'Phone Loan', 'Loans', 581568, 'expense'),
        (user_id_var, today_date, 'Car Parking', 'Transport', 10000, 'expense')
    ON CONFLICT DO NOTHING;

    GET DIAGNOSTICS inserted_count = ROW_COUNT;
    
    RAISE NOTICE '✅ Successfully inserted % transactions', inserted_count;
    RAISE NOTICE '💰 Total amount: 8,829,568 UGX';
END $$;

-- =====================================================
-- Alternative: If you know the user ID, use this instead:
-- =====================================================
/*
-- Replace 'USER_ID_HERE' with the actual user UUID
INSERT INTO public.transactions (user_id, date, description, category, amount, type) VALUES
    ('USER_ID_HERE', CURRENT_DATE, 'Tithe', 'Tithe & Donations', 860000, 'expense'),
    ('USER_ID_HERE', CURRENT_DATE, 'Jennifer', 'Family Support', 400000, 'expense'),
    -- ... (rest of transactions)
ON CONFLICT DO NOTHING;
*/

-- =====================================================
-- Verify the data was inserted:
-- =====================================================
/*
SELECT 
    COUNT(*) as total_transactions,
    SUM(amount) as total_amount,
    category,
    COUNT(*) as count
FROM public.transactions
WHERE user_id = (SELECT id FROM auth.users WHERE email LIKE '%ewatyeks%' LIMIT 1)
GROUP BY category
ORDER BY total_amount DESC;
*/

