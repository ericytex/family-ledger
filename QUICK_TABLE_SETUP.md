# Quick Table Setup - New Database

## ✅ All Tables Creation Script

I've created a **complete script** that creates ALL tables in your new database.

## 🚀 One-Step Setup

### Run This File:
**`supabase/migrations/CREATE_ALL_TABLES.sql`**

In Supabase Dashboard:
1. Go to SQL Editor
2. Open `CREATE_ALL_TABLES.sql`
3. Copy entire file
4. Paste and Run

## 📊 What Gets Created

### 4 Main Tables:

1. **✅ transactions**
   - All columns including `user_id`
   - Indexes for performance
   - RLS policies

2. **✅ budgets**
   - All columns including `user_id`
   - Period tracking
   - Alert thresholds
   - Updated_at trigger

3. **✅ user_profiles**
   - Unique handles
   - Display names
   - Auto-creation trigger

4. **✅ budget_shares**
   - Sharing relationships
   - Permissions
   - Owner tracking

### Plus:
- ✅ All indexes
- ✅ All RLS policies
- ✅ All triggers
- ✅ All functions

## 🔍 Verify After Running

Run: `scripts/verify-all-tables.sql`

Should show:
- ✅ transactions table: EXISTS
- ✅ budgets table: EXISTS
- ✅ user_profiles table: EXISTS
- ✅ budget_shares table: EXISTS

## ⚠️ Important Notes

- **Safe to run multiple times** - uses `IF NOT EXISTS`
- **Won't delete existing data** - only creates missing tables
- **Complete setup** - everything in one script

---

**This script replaces the need to run multiple migrations. It creates everything from scratch!**

