# Migration Instructions

## How to Apply Migrations

Since the Supabase CLI requires Docker (which may not be running), you can apply the migrations directly through the Supabase Dashboard.

### Option 1: Use the Combined Migration File (Recommended)

1. **Open Supabase Dashboard**
   - Go to https://supabase.com/dashboard
   - Select your project (ID: `xceeqtyikstwpgxfztoy`)

2. **Navigate to SQL Editor**
   - Click on "SQL Editor" in the left sidebar
   - Click "New query"

3. **Run the Combined Migration**
   - Open the file: `supabase/migrations/APPLY_ALL_MIGRATIONS.sql`
   - Copy the entire contents
   - Paste into the SQL Editor
   - Click "Run" or press `Cmd+Enter` (Mac) / `Ctrl+Enter` (Windows/Linux)

4. **Verify Success**
   - Check for any errors in the output
   - All migrations should complete successfully

### Option 2: Apply Migrations Individually

If you prefer to run migrations one at a time:

1. Run in order:
   - `20251126000000_add_budgets_table.sql`
   - `20251126000002_user_profiles_and_sharing.sql`
   - `20251126000003_shared_transactions.sql`

2. Skip `20251126000001_update_rls_policies.sql` (it's included in the combined file)

### What Gets Created

The migrations will create:

1. **Budgets Table**
   - Table for budget management
   - Indexes for performance
   - RLS policies

2. **User Profiles & Sharing**
   - `user_profiles` table with unique handles
   - `budget_shares` table for sharing
   - Automatic profile creation on signup
   - RLS policies for data isolation

3. **Shared Transactions**
   - RLS policies to view shared transactions
   - Function to check transaction sharing status

### After Migration

1. **Test the Application**
   - Sign up a new user (profile will be auto-created)
   - Create a budget
   - Share a budget with another user
   - Verify shared transactions appear

2. **Verify Data**
   - Check that existing transactions have `user_id` set (may need manual update)
   - Verify RLS policies are working correctly

### Troubleshooting

**If you get "relation already exists" errors:**
- Some tables may already exist
- The migration uses `IF NOT EXISTS` clauses, so it's safe to re-run
- You can ignore these warnings

**If RLS policies fail:**
- Make sure you're running as a database admin
- Check that the policies don't already exist
- The migration uses `DO $$ BEGIN ... END $$` blocks to check before creating

**If user_id columns are missing:**
- Existing transactions/budgets may not have `user_id` set
- You may need to manually update them:
  ```sql
  UPDATE transactions SET user_id = (SELECT id FROM auth.users LIMIT 1) WHERE user_id IS NULL;
  UPDATE budgets SET user_id = (SELECT id FROM auth.users LIMIT 1) WHERE user_id IS NULL;
  ```

---

**Note**: The combined migration file (`APPLY_ALL_MIGRATIONS.sql`) is idempotent - it's safe to run multiple times.

