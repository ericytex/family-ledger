# Fix Transaction Insertion Issues

## Step 1: Verify Database Setup

Run this in Supabase Dashboard SQL Editor:
- File: `scripts/verify-transaction-setup.sql`

This will check:
- ✅ `user_id` column exists
- ✅ RLS policies are configured
- ✅ Insert policy allows authenticated users

## Step 2: Ensure Migration is Run

**Critical**: The migration must be run first!

1. Go to Supabase Dashboard
2. Run: `supabase/migrations/APPLY_ALL_MIGRATIONS.sql`
3. Verify it completes successfully

## Step 3: Check Authentication

The app requires authentication. Make sure:

1. **User is logged in**
   - Check if you see the login page
   - Sign up or log in with an account
   - Verify you can access the main dashboard

2. **Check browser console**
   - Open DevTools (F12)
   - Look for authentication errors
   - Check Network tab for failed requests

## Step 4: Test Transaction Insert

### In the App:
1. Log in
2. Try to add a transaction
3. Check the error message (now shows detailed errors)

### Common Error Messages:

**"You must be logged in"**
- Solution: Log in first
- Check AuthGuard is working

**"new row violates row-level security policy"**
- Solution: RLS policy issue
- Run the migration again
- Or manually create the insert policy (see below)

**"column user_id does not exist"**
- Solution: Migration not run
- Run `APPLY_ALL_MIGRATIONS.sql`

## Quick Fix: Create Missing Policy

If insert policy is missing, run this in Supabase Dashboard:

```sql
CREATE POLICY "Users can insert their own transactions"
ON public.transactions
FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());
```

## Verify Everything Works

1. **Check user_id column exists:**
```sql
SELECT column_name FROM information_schema.columns 
WHERE table_name = 'transactions' AND column_name = 'user_id';
```

2. **Check policies:**
```sql
SELECT policyname, cmd FROM pg_policies 
WHERE tablename = 'transactions';
```

3. **Test insert (as authenticated user):**
```sql
-- This will only work if you're logged in
INSERT INTO public.transactions (user_id, date, description, category, amount, type)
VALUES (auth.uid(), CURRENT_DATE, 'Test', 'Other', 1000, 'expense');
```

## Debug Checklist

- [ ] Migration has been run (`APPLY_ALL_MIGRATIONS.sql`)
- [ ] `user_id` column exists in transactions table
- [ ] RLS policies are created
- [ ] User is logged in to the app
- [ ] Browser console shows no auth errors
- [ ] Network requests are successful (check DevTools)

## Improved Error Messages

The code now shows:
- ✅ Clear authentication errors
- ✅ Detailed database errors
- ✅ RLS policy violation messages
- ✅ Console logging for debugging

## Next Steps

1. **Run verification script** (`verify-transaction-setup.sql`)
2. **Fix any issues** it reports
3. **Test in the app** - try adding a transaction
4. **Check error messages** - they're now more helpful

---

**Most Common Issue**: Migration not run. Make sure `APPLY_ALL_MIGRATIONS.sql` has been executed!

