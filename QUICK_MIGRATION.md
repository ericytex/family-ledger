# Quick Migration Guide

## The Issue
The migration script is encountering IPv6 connectivity issues. The easiest solution is to use the Supabase Dashboard.

## ✅ Easiest Solution: Use Supabase Dashboard

### Step 1: Open Supabase Dashboard
1. Go to: https://supabase.com/dashboard
2. Sign in to your account
3. Select your project: **yfmxxkabshnplmjlmkaz**

### Step 2: Open SQL Editor
1. Click **"SQL Editor"** in the left sidebar
2. Click **"New query"** button

### Step 3: Run Migration
1. Open the file: `supabase/migrations/APPLY_ALL_MIGRATIONS.sql`
2. **Copy the entire contents** of the file
3. **Paste** into the SQL Editor
4. Click **"Run"** button (or press `Cmd+Enter` / `Ctrl+Enter`)

### Step 4: Verify
- You should see "Success" message
- Check for any errors (there shouldn't be any)
- The migration is idempotent (safe to run multiple times)

## What Gets Created

✅ **Budgets table** - For budget management  
✅ **User profiles** - With unique handles  
✅ **Budget shares** - Sharing system  
✅ **RLS policies** - Security and isolation  
✅ **Shared transactions** - Transaction visibility  
✅ **Triggers** - Auto profile creation  

## After Migration

1. **Get your Supabase Anon Key**
   - Go to Project Settings → API
   - Copy the "anon" public key

2. **Update `.env` file**
   ```env
   VITE_SUPABASE_PUBLISHABLE_KEY=your_anon_key_here
   ```

3. **Test the App**
   - Start dev server: `npm run dev`
   - Sign up a new user
   - Create a budget
   - Share a budget with another user

## Alternative: Fix Network (Advanced)

If you want to use the script instead:

1. **Disable IPv6 temporarily** (macOS):
   ```bash
   sudo networksetup -setv6off Wi-Fi
   ```

2. **Or use IPv4 DNS**:
   - Add to `/etc/hosts`: `[IPv4_ADDRESS] db.yfmxxkabshnplmjlmkaz.supabase.co`

3. **Then run**:
   ```bash
   npm run migrate
   ```

---

**Recommendation**: Use the Supabase Dashboard method - it's faster and more reliable! 🚀

