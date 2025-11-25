# Seed Data Instructions for ewatyeks Account

## Quick Method: Use Supabase Dashboard

### Step 1: Open SQL Editor
1. Go to https://supabase.com/dashboard
2. Select your project: `yfmxxkabshnplmjlmkaz`
3. Click **"SQL Editor"** → **"New query"**

### Step 2: Run the Seed Script
1. Open the file: `scripts/seed-ewatyeks-data.sql`
2. **Copy the entire contents**
3. **Paste** into SQL Editor
4. Click **"Run"** (Cmd+Enter / Ctrl+Enter)

### Step 3: Verify
The script will:
- ✅ Find the user account (by email containing "ewatyek")
- ✅ Insert 27 expense transactions
- ✅ Show success message with count

## What Gets Added

**27 Expense Transactions:**
- Tithe & Donations: 860,000 UGX
- Family Support: 2,085,000 UGX (6 transactions)
- Education: 1,150,000 UGX
- Home Improvement: 1,000,000 UGX
- Transport: 810,000 UGX
- Loans: 961,568 UGX (3 transactions)
- Household: 1,000,000 UGX
- Utilities: 270,000 UGX (3 transactions)
- Health: 120,000 UGX
- Home Services: 155,000 UGX (2 transactions)
- Groceries: 274,000 UGX (3 transactions)
- Cleaning Supplies: 62,000 UGX (2 transactions)
- Food & Drinks: 82,000 UGX

**Total: 8,829,568 UGX**

## If User Not Found

If the script can't find the user, you have two options:

### Option 1: Update the Email Pattern
Edit the SQL file and change:
```sql
WHERE email LIKE '%ewatyek%'
```
To match the actual email, e.g.:
```sql
WHERE email = 'ewatyeks@example.com'
```

### Option 2: Use User ID Directly
1. Find the user ID in Supabase Dashboard:
   - Go to **Authentication** → **Users**
   - Find the user and copy their UUID

2. Use the alternative SQL at the bottom of the seed file:
   - Replace `'USER_ID_HERE'` with the actual UUID
   - Run that version instead

## Verify Data

After running, verify with:
```sql
SELECT 
    COUNT(*) as total_transactions,
    SUM(amount) as total_amount,
    category,
    COUNT(*) as count
FROM public.transactions
WHERE user_id = (SELECT id FROM auth.users WHERE email LIKE '%ewatyek%' LIMIT 1)
GROUP BY category
ORDER BY total_amount DESC;
```

## Date

All transactions are set to **today's date** (`CURRENT_DATE`). If you want a different date, edit the SQL file and change:
```sql
today_date DATE := CURRENT_DATE;
```
To:
```sql
today_date DATE := '2024-11-26';  -- Your desired date
```

---

**Note**: The script uses `ON CONFLICT DO NOTHING`, so it's safe to run multiple times - it won't create duplicates.

