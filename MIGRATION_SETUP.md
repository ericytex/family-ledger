# Migration Setup for New Supabase

## Setup Instructions

### 1. Install Dependencies

```bash
npm install postgres
```

### 2. Configure Environment Variables

Create a `.env` file in the root directory:

```env
DATABASE_URL=postgresql://postgres:GhY4$.FE7YPVGmu@db.yfmxxkabshnplmjlmkaz.supabase.co:5432/postgres

# Also update your Supabase client config
VITE_SUPABASE_URL=https://yfmxxkabshnplmjlmkaz.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your_anon_key_here
```

**Important**: The password contains special characters (`$`), so make sure it's properly escaped or quoted in your `.env` file.

### 3. Run Migrations

```bash
npm run migrate
```

This will:
- Connect to your new Supabase database
- Execute all migrations
- Set up all tables, policies, and functions
- Verify the setup

### 4. Update Supabase Client Configuration

Make sure your `src/integrations/supabase/client.ts` uses the new Supabase URL:
- Project URL: `https://yfmxxkabshnplmjlmkaz.supabase.co`
- Get your anon key from the Supabase dashboard

## What Gets Created

The migration will create:

1. **Budgets Table**
   - Full budget management system
   - Period tracking (monthly/yearly)
   - Alert thresholds

2. **User Profiles**
   - Unique handles for each user
   - Automatic profile creation on signup
   - Display name management

3. **Budget Sharing**
   - Share budgets with other users by handle
   - View/edit permissions
   - Complete sharing system

4. **Shared Transactions**
   - Automatic transaction visibility for shared budgets
   - Read-only access for shared transactions
   - Privacy controls

5. **RLS Policies**
   - Complete data isolation
   - Secure sharing access
   - User-specific data access

## Verification

After running migrations, verify:

1. **Check Tables**
   ```sql
   SELECT table_name FROM information_schema.tables 
   WHERE table_schema = 'public' 
   ORDER BY table_name;
   ```
   
   Should show: `budgets`, `budget_shares`, `transactions`, `user_profiles`

2. **Check Policies**
   ```sql
   SELECT tablename, policyname FROM pg_policies 
   WHERE schemaname = 'public' 
   ORDER BY tablename, policyname;
   ```

3. **Test the App**
   - Sign up a new user
   - Create a budget
   - Share a budget
   - Verify shared transactions appear

## Troubleshooting

**Connection Issues:**
- Verify DATABASE_URL is correct
- Check password is properly escaped
- Ensure network access to Supabase

**Migration Errors:**
- Check if tables already exist (migration is idempotent)
- Verify you have admin access to the database
- Check Supabase dashboard for any restrictions

**RLS Policy Issues:**
- Policies are created with proper checks
- Anonymous access is enabled for backward compatibility
- Authenticated users have proper access

---

**Note**: The migration script uses the `postgres` package to connect directly to your database and execute SQL migrations.

