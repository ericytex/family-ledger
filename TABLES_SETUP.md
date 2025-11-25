# Complete Tables Setup Guide

## Overview

This guide ensures ALL tables are created in your new Supabase database.

## Required Tables

The application needs these 4 main tables:

1. **transactions** - Core transaction data
2. **budgets** - Budget management
3. **user_profiles** - User handles and profiles
4. **budget_shares** - Budget sharing between users

## Step 1: Verify Current State

Run this in Supabase Dashboard SQL Editor:
- File: `scripts/verify-all-tables.sql`

This will show:
- ✅ Which tables exist
- ❌ Which tables are missing
- Column structure of each table

## Step 2: Create All Tables

Run this in Supabase Dashboard SQL Editor:
- File: `supabase/migrations/CREATE_ALL_TABLES.sql`

This single script will:
- ✅ Create all 4 tables
- ✅ Add all required columns (including `user_id`)
- ✅ Create all indexes
- ✅ Set up RLS policies
- ✅ Create triggers and functions
- ✅ Configure everything needed

## What Gets Created

### 1. transactions Table
- Core fields: id, date, description, category, amount, type
- **user_id** column for ownership
- Indexes for performance
- RLS policies for security

### 2. budgets Table
- Budget fields: category, amount, period_type, period_start, period_end
- **user_id** column for ownership
- Alert threshold
- Updated_at trigger
- RLS policies

### 3. user_profiles Table
- Handle (unique identifier)
- Display name
- Links to auth.users
- Auto-creation trigger

### 4. budget_shares Table
- Links budgets to users
- Permission levels (view/edit)
- Owner and shared_with relationships

## Step 3: Verify Everything

After running `CREATE_ALL_TABLES.sql`, run `verify-all-tables.sql` again to confirm:

```sql
-- Should show all 4 tables
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_type = 'BASE TABLE'
ORDER BY table_name;
```

Expected output:
- budgets
- budget_shares
- transactions
- user_profiles

## Quick Setup (One Command)

**Just run**: `supabase/migrations/CREATE_ALL_TABLES.sql`

This creates EVERYTHING in one go!

## After Setup

1. ✅ All tables created
2. ✅ All columns present (including user_id)
3. ✅ All indexes created
4. ✅ All RLS policies configured
5. ✅ Triggers and functions ready

## Troubleshooting

**If tables already exist:**
- The script uses `CREATE TABLE IF NOT EXISTS`
- Safe to run multiple times
- Won't duplicate tables

**If you get errors:**
- Check if you have admin access
- Verify you're in the correct database
- Check error messages for specific issues

---

**Note**: `CREATE_ALL_TABLES.sql` is a complete, standalone script that sets up the entire database from scratch.

