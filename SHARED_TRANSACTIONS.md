# Shared Transactions Feature

## Overview

When budgets are shared with users, the related transactions are automatically visible to those users. This provides complete transparency - if you can see a budget, you can see the transactions that contribute to it.

## How It Works

### Automatic Sharing
- When a budget is shared with a user, all expense transactions that:
  1. Match the budget's category
  2. Fall within the budget's period (between `period_start` and `period_end`)
  3. Are expense transactions (income is always private)
  
  ...are automatically visible to the user the budget is shared with.

### Privacy Rules
- **Income transactions**: Always private, never shared
- **Expense transactions**: Only shared if they match a shared budget's category and period
- **Own transactions**: Always visible to the owner
- **Shared transactions**: Read-only access (cannot edit or delete)

## Database Implementation

### RLS Policies
The Row Level Security (RLS) policy `"Users can view transactions from shared budgets"` allows users to view transactions that:
- Are expense type
- Match a budget category that has been shared with them
- Fall within the shared budget's period

### Query Logic
1. Fetch user's own transactions (filtered by `user_id`)
2. Fetch budgets shared with the user
3. Fetch transactions matching shared budget categories and periods
4. Combine and deduplicate
5. Mark shared transactions with `is_shared: true`

## User Interface

### Transaction Table
- **Shared Indicator**: Badge showing "Shared" with users icon
- **Visual Distinction**: Shared transactions have a subtle background color
- **Read-Only**: Edit and delete buttons are hidden for shared transactions
- **Status Text**: Shows "View only" in the action column

### Summary Cards
- Only count own transactions (excludes shared transactions)
- Income, expenses, and balance reflect only user's own data

### Category Breakdown
- Only includes own transactions
- Shared transactions don't affect personal analytics

## Security

### Data Isolation
- Users can only see transactions they own or that match shared budgets
- RLS policies enforce this at the database level
- No cross-user data leakage

### Access Control
- Shared transactions are read-only
- Cannot modify or delete shared transactions
- Only expense transactions are shared (income remains private)

## Example Scenario

1. **User A** creates a budget:
   - Category: "Groceries"
   - Period: January 1-31, 2024
   - Amount: 500,000 UGX

2. **User A** adds transactions:
   - Jan 5: Groceries - 50,000 UGX
   - Jan 15: Groceries - 75,000 UGX
   - Jan 20: Groceries - 100,000 UGX

3. **User A** shares the budget with **User B** (handle: `@user_b`)

4. **User B** can now see:
   - The shared budget in "Shared With Me" tab
   - All three grocery transactions in the transaction table
   - Transactions marked with "Shared" badge
   - Read-only access (cannot edit/delete)

5. **User B** cannot see:
   - User A's income transactions
   - Transactions outside the budget period
   - Transactions in other categories
   - User A's other budgets (unless shared)

## Migration

Run migration `20251126000003_shared_transactions.sql` to:
1. Update RLS policies for transaction viewing
2. Allow viewing transactions from shared budgets
3. Maintain data isolation for own transactions

## API Changes

### Transaction Interface
```typescript
interface Transaction {
  // ... existing fields
  is_shared?: boolean;        // Indicates if from shared budget
  shared_from_user?: string;  // Owner's user ID if shared
}
```

### Updated Functions
- `getTransactions()`: Now includes shared transactions
- `getSummary()`: Excludes shared transactions (only own data)
- `getCategoryBreakdown()`: Excludes shared transactions

## Benefits

1. **Transparency**: See exactly what expenses contribute to shared budgets
2. **Collaboration**: Family members can see spending patterns
3. **Accountability**: Track spending against shared budgets
4. **Privacy**: Income and unrelated transactions remain private
5. **Security**: Read-only access prevents accidental modifications

## Future Enhancements

- [ ] Filter to show only shared transactions
- [ ] Show owner information for shared transactions
- [ ] Notification when new transactions match shared budgets
- [ ] Analytics for shared budgets
- [ ] Export shared transaction data

---

**Last Updated**: November 26, 2024

