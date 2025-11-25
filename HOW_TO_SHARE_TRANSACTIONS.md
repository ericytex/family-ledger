# How to Share Transactions with Other Users

## Overview

Transactions are shared automatically when you share a **budget** with another user. When you share a budget, all expense transactions that match the budget's category and fall within the budget's time period become visible to the shared user.

## Step-by-Step Guide

### Step 1: Create a Budget

1. Go to the **Budgets** tab in the app
2. Fill out the budget form:
   - **Category**: Choose the category you want to share (e.g., "Groceries", "Transport", "Family Support")
   - **Amount**: Set your budget limit
   - **Period Type**: Choose "monthly" or "yearly"
   - **Start Date** and **End Date**: Set the time period
3. Click **Create Budget**

### Step 2: Edit the Budget to Share It

1. In the **Budget Status** section, find the budget you just created
2. Click the **Edit** button (pencil icon) on that budget
3. The budget form will appear with the budget details pre-filled

### Step 3: Share the Budget

1. Once you're editing a budget, a **"Share Budget"** card will appear below the form
2. In the **User Handle** field, enter the other user's unique handle (e.g., `ewatyeks`, `john_doe`)
   - You can find your own handle in the **User Profile** card at the top
   - Handles are lowercase, 3-20 characters, and can contain letters, numbers, and underscores
3. Choose the **Permission** level:
   - **View**: The user can only see the budget and related transactions (read-only)
   - **Edit**: The user can modify the budget (future feature)
4. Click **Share**

### Step 4: Transactions Are Automatically Shared

Once a budget is shared, **all expense transactions** that:
- Match the budget's **category**
- Fall within the budget's **period** (between start and end dates)
- Are of type **"expense"** (income is always private)

...will automatically become visible to the user you shared with!

## How Shared Transactions Appear

### For You (Owner)
- Your transactions appear normally
- You can edit and delete your own transactions
- You see a list of who has access to each budget

### For Shared Users
- Shared transactions appear in their transaction list with a **"Shared"** badge
- They can see the transaction details but **cannot edit or delete** them
- Shared transactions have a subtle background color to distinguish them
- They appear in the **"Shared With Me"** tab under Budgets

## Important Notes

### Privacy Rules
- ✅ **Expense transactions**: Shared if they match a shared budget's category and period
- ❌ **Income transactions**: Always private, never shared
- ✅ **Your own transactions**: Always visible to you
- 🔒 **Shared transactions**: Read-only for the shared user

### What Gets Shared
- Only transactions that **exactly match** the budget's category
- Only transactions within the budget's **date range**
- Only **expense** transactions (income stays private)

### Example

If you:
1. Create a budget for "Groceries" from January 1 to January 31
2. Share it with user `@john_doe`
3. Add transactions like:
   - "Milk" - Groceries - Jan 5 ✅ (will be shared)
   - "Gas" - Transport - Jan 10 ❌ (different category, won't be shared)
   - "Salary" - Income - Jan 1 ❌ (income, never shared)

Then `@john_doe` will see:
- ✅ The "Milk" transaction (matches category and period)
- ❌ Not the "Gas" transaction (different category)
- ❌ Not the "Salary" transaction (income is private)

## Managing Shared Budgets

### View Who Has Access
- When editing a budget, the **"Shared With"** section shows all users who have access
- You can see their handles and permission levels

### Remove Access
- Click the **X** button next to a user's name in the "Shared With" section
- This will immediately remove their access to the budget and related transactions

### View Budgets Shared With You
- Go to the **Budgets** tab
- Click the **"Shared With Me"** tab
- You'll see all budgets that others have shared with you
- These are read-only

## Troubleshooting

### "User not found" Error
- Make sure you're entering the exact handle (case-sensitive, lowercase)
- Ask the user to check their handle in their User Profile card
- Handles must be 3-20 characters, lowercase, alphanumeric with underscores

### Transactions Not Appearing for Shared User
- Check that the transaction category **exactly matches** the budget category
- Verify the transaction date is **within** the budget's period (start to end date)
- Ensure the transaction is an **expense** (income is never shared)
- Make sure the budget was successfully shared (check "Shared With" section)

### Can't See Share Option
- Make sure you're **editing** a budget (click the Edit button)
- The Share Budget card only appears when editing an existing budget
- You must be the owner of the budget to share it

## Quick Reference

| Action | Location |
|--------|----------|
| Create Budget | Budgets tab → Budget Form |
| Edit Budget | Budgets tab → Budget Status → Click Edit |
| Share Budget | When editing → Share Budget card |
| View Your Handle | Budgets tab → User Profile card |
| View Shared Budgets | Budgets tab → "Shared With Me" tab |
| Remove Share | When editing → Share Budget card → Click X |

---

**Need Help?** Check the `SHARING_FEATURE.md` and `SHARED_TRANSACTIONS.md` files for more technical details.

