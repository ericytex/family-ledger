# Troubleshooting Transaction Insertion

## Common Issues

### 1. "You must be logged in" Error

**Problem**: User is not authenticated when trying to add a transaction.

**Solution**:
- Make sure you're logged in to the app
- Check that authentication is working
- Verify the login page is accessible

### 2. RLS Policy Blocking Insert

**Problem**: Row Level Security policies are preventing transaction insertion.

**Solution**: Run this in Supabase Dashboard SQL Editor to check policies:

```sql
SELECT 
    tablename,
    policyname,
    cmd,
    qual,
    with_check
FROM pg_policies
WHERE schemaname = 'public' 
AND tablename = 'transactions';
```

Make sure these policies exist:
- "Users can insert their own transactions"
- "Users can view their own transactions"

### 3. user_id Column Missing

**Problem**: The `user_id` column doesn't exist in the transactions table.

**Solution**: Run the migration `APPLY_ALL_MIGRATIONS.sql` which adds the `user_id` column.

### 4. user_id is NULL

**Problem**: Transactions are being inserted but `user_id` is NULL.

**Solution**: 
- Check that `auth.uid()` returns a value
- Verify the user is authenticated
- Check the `addTransaction` function is getting the user ID

## Testing Steps

### Step 1: Test Authentication
1. Open the app
2. Try to log in
3. Check browser console for auth errors

### Step 2: Test Transaction Insert (SQL)
Run `scripts/test-transaction-insert.sql` in Supabase Dashboard to verify:
- Authentication is working
- RLS policies allow insertion
- Transaction can be inserted

### Step 3: Test in App
1. Log in to the app
2. Try to add a transaction
3. Check browser console for errors
4. Check Network tab for API errors

## Debug Checklist

- [ ] User is logged in (check auth state)
- [ ] `user_id` column exists in transactions table
- [ ] RLS policies are correctly configured
- [ ] Migration has been run
- [ ] No console errors in browser
- [ ] Network requests are successful
- [ ] Error messages are clear

## Quick Fix: Verify RLS Policies

Run this in Supabase Dashboard:

```sql
-- Check if insert policy exists
SELECT * FROM pg_policies 
WHERE tablename = 'transactions' 
AND policyname = 'Users can insert their own transactions';

-- If it doesn't exist, create it:
CREATE POLICY "Users can insert their own transactions"
ON public.transactions
FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());
```

## Check Current User

In the app console, run:
```javascript
// Check if user is authenticated
const { data: { user } } = await supabase.auth.getUser();
console.log('Current user:', user);
```

If `user` is null, you need to log in first.

