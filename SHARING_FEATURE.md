# Budget Sharing Feature

## Overview

Users can now share budgets with other users using unique handles, fostering transparency and collaboration. Each user has their own private budget space that starts empty.

## Features

### 1. User Profiles with Unique Handles
- Each user automatically gets a unique handle (e.g., `@john_doe`)
- Handles are generated from email addresses or user IDs
- Handles must be 3-20 characters, lowercase alphanumeric with underscores
- Users can view and copy their handle to share with others
- Display names can be customized

### 2. Budget Sharing
- Budget owners can share budgets with other users by entering their handle
- Two permission levels:
  - **View**: Read-only access to view budget status
  - **Edit**: Can modify the budget (future enhancement)
- Share management: View who has access and remove shares
- Real-time updates when budgets are shared

### 3. Private Budget Spaces
- Each user has their own private budget space
- Spaces start empty - users create their own budgets
- Complete data isolation between users
- Only budgets you create or are shared with you are visible

### 4. Shared Budgets View
- Dedicated section to view budgets shared with you
- Read-only access for transparency
- Clear indication that budgets are shared
- Organized view separate from your own budgets

## Database Schema

### New Tables

1. **user_profiles**
   - `id` (UUID, references auth.users)
   - `handle` (TEXT, unique, 3-20 chars)
   - `display_name` (TEXT, nullable)
   - `created_at`, `updated_at` (timestamps)

2. **budget_shares**
   - `id` (UUID, primary key)
   - `budget_id` (UUID, references budgets)
   - `owner_id` (UUID, references auth.users)
   - `shared_with_id` (UUID, references auth.users)
   - `permission` (TEXT: 'view' or 'edit')
   - `created_at` (timestamp)

### Updated Tables

- **budgets**: Added `user_id` column for ownership
- **transactions**: Added `user_id` column for ownership

## Security

### Row Level Security (RLS)
- Users can only view their own transactions and budgets
- Shared budgets are accessible based on `budget_shares` table
- Users can only share budgets they own
- Profile updates restricted to own profile

### Data Isolation
- All queries filter by `user_id`
- Shared access controlled through `budget_shares` table
- No cross-user data leakage

## User Interface

### Profile Management
- **UserProfileCard**: Shows handle, display name
- Copy handle button for easy sharing
- Edit display name functionality

### Budget Sharing
- **BudgetSharing**: Component shown when editing a budget
- Enter handle to share
- Select permission level (view/edit)
- List of users with access
- Remove access functionality

### Shared Budgets
- **SharedBudgets**: Dedicated tab in budgets section
- Shows all budgets shared with you
- Read-only view with clear indicators
- Organized display

## Usage Flow

1. **User Registration**
   - User signs up → Profile automatically created with unique handle
   - Handle generated from email or user ID

2. **Sharing a Budget**
   - User creates/edits a budget
   - Opens sharing panel
   - Enters recipient's handle (e.g., `@jane_smith`)
   - Selects permission level
   - Budget is shared

3. **Viewing Shared Budgets**
   - Navigate to "Shared With Me" tab
   - View all budgets shared with you
   - Read-only access for transparency

4. **Managing Shares**
   - View who has access to your budgets
   - Remove access if needed
   - Update permissions (future)

## API Functions

### User Profiles
- `getCurrentUserProfile()`: Get current user's profile
- `getUserProfileByHandle(handle)`: Find user by handle
- `updateUserProfile(updates)`: Update profile

### Budget Sharing
- `shareBudget(budgetId, handle, permission)`: Share a budget
- `getBudgetShares(budgetId)`: Get all shares for a budget
- `removeBudgetShare(shareId)`: Remove a share
- `getSharedBudgets()`: Get budgets shared with current user
- `getSharedBudgetStatuses()`: Get statuses of shared budgets

## Future Enhancements

- [ ] Edit permission for shared budgets
- [ ] Notifications when budgets are shared
- [ ] Family groups for easier sharing
- [ ] Bulk sharing operations
- [ ] Share expiration dates
- [ ] Activity log for shared budgets

## Migration Notes

Run the migration `20251126000002_user_profiles_and_sharing.sql` to:
1. Create user_profiles table
2. Create budget_shares table
3. Add user_id columns to budgets and transactions
4. Set up RLS policies
5. Create trigger for automatic profile creation

---

**Last Updated**: November 26, 2024

