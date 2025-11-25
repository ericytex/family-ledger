# Projects Feature

## Overview

Projects allow users to group budgets and transactions together, making it easy to share entire financial contexts with other users. Instead of sharing individual budgets, you can now share a complete project that contains all related budgets and transactions.

## Features

### 1. Project Creation
- Create projects with a name and optional description
- Projects act as containers for budgets and transactions
- Each project belongs to a single owner

### 2. Project Sharing
- Share entire projects with other users using their unique handles
- Two permission levels:
  - **View**: Read-only access to all budgets and transactions in the project
  - **Edit**: Can modify budgets and transactions in the project (future enhancement)
- When a project is shared, all budgets and transactions in that project become visible to the shared user

### 3. Budget and Transaction Association
- When creating a budget or transaction, you can optionally assign it to a project
- Budgets and transactions can exist without a project (standalone)
- Filtering and viewing by project is supported

### 4. Project Management
- View all your own projects
- View projects shared with you
- Edit project details (name, description)
- Delete projects (cascades to budgets and transactions)

## Database Schema

### New Tables

1. **projects**
   - `id` (UUID, primary key)
   - `name` (TEXT, required)
   - `description` (TEXT, nullable)
   - `owner_id` (UUID, references auth.users)
   - `created_at`, `updated_at` (timestamps)

2. **project_shares**
   - `id` (UUID, primary key)
   - `project_id` (UUID, references projects)
   - `owner_id` (UUID, references auth.users)
   - `shared_with_id` (UUID, references auth.users)
   - `permission` (TEXT: 'view' or 'edit')
   - `created_at` (timestamp)

### Updated Tables

- **budgets**: Added `project_id` (UUID, nullable, references projects)
- **transactions**: Added `project_id` (UUID, nullable, references projects)

## Row Level Security (RLS)

### Projects
- Users can view projects they own or are shared with
- Users can create their own projects
- Users can update their own projects or projects shared with edit permission
- Users can delete only their own projects

### Project Shares
- Users can view shares they own or are shared with
- Project owners can create shares
- Project owners can delete shares

### Budgets and Transactions
- Updated RLS policies to allow access to budgets/transactions in shared projects
- Users can view budgets/transactions in projects they have access to

## Usage

### Creating a Project
1. Go to the Projects tab
2. Fill out the project form with name and optional description
3. Click "Create Project"

### Adding Budgets/Transactions to a Project
1. When creating a budget or transaction, select a project from the dropdown
2. The budget/transaction will be associated with that project
3. If no project is selected, it remains standalone

### Sharing a Project
1. Edit a project you own
2. Use the "Share Project" card to add users by their handle
3. Choose permission level (view or edit)
4. All budgets and transactions in the project become visible to shared users

### Viewing Projects
- **My Projects**: Shows all projects you own
- **Shared With Me**: Shows projects others have shared with you
- Click on a project to filter budgets and transactions by that project

## Migration

Run the migration file `supabase/migrations/20251127000000_add_projects.sql` in your Supabase Dashboard SQL Editor to add the projects feature to your database.

## Benefits

1. **Organized Financial Context**: Group related budgets and transactions together
2. **Easy Sharing**: Share entire financial contexts instead of individual budgets
3. **Better Collaboration**: Multiple users can work on the same project
4. **Flexible**: Budgets and transactions can still exist without projects

