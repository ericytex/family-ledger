# Family Budget Tracker

A comprehensive, cloud-enabled budget tracking application for families to manage income, expenses, and budgets with real-time synchronization, analytics, and export capabilities.

## 🚀 Features

### Core Functionality
- **Transaction Management**: Add, edit, and delete income/expense transactions
- **Financial Dashboard**: Real-time summary cards showing total income, expenses, and balance
- **Category Tracking**: Predefined categories for income and expenses
- **Data Visualization**: Interactive charts for expense breakdown and balance trends
- **Real-time Updates**: Supabase real-time subscriptions for live data synchronization

### Budgeting & Planning
- **Budget Creation**: Set monthly or yearly budgets per category
- **Budget Tracking**: Visual indicators showing budget vs actual spending
- **Budget Alerts**: Automatic notifications when approaching or exceeding budget limits
- **Budget Status Dashboard**: Overview of all budgets with status indicators (On Track, Warning, Over Budget)

### User Authentication & Security
- **Secure Authentication**: Supabase Auth with email/password login
- **User-specific Data**: Row Level Security (RLS) policies for data isolation
- **Session Management**: Persistent sessions with automatic token refresh

### Data Export & Backup
- **CSV Export**: Export all transactions, budgets, and summaries to CSV
- **PDF Export**: Generate comprehensive PDF reports for printing or sharing
- **Complete Data Export**: Includes transactions, budgets, category breakdowns, and status reports

### Analytics & Insights
- **Spending Recommendations**: AI-powered suggestions based on spending patterns
- **Category Analysis**: Identify high-spending categories and trends
- **Monthly Comparisons**: Track spending changes over time
- **Savings Opportunities**: Recommendations for improving savings rate

### Offline Support
- **Progressive Web App (PWA)**: Installable on mobile devices
- **Service Worker**: Cached assets for offline access
- **Network-first Strategy**: Automatic sync when connection is restored

## 🛠️ Technology Stack

### Frontend
- **React 18.3.1**: UI framework
- **TypeScript 5.8.3**: Type safety
- **Vite 5.4.19**: Build tool and dev server
- **Tailwind CSS 3.4.17**: Utility-first CSS framework
- **shadcn/ui**: High-quality React components

### State Management & Data
- **TanStack Query 5.83.0**: Server state management and caching
- **React Router 6.30.1**: Client-side routing
- **Zod 3.25.76**: Schema validation

### Backend & Database
- **Supabase 2.84.0**: Backend-as-a-Service
  - PostgreSQL database
  - Real-time subscriptions
  - Authentication
  - Row Level Security (RLS)

### UI Components
- **Radix UI**: Accessible component primitives
- **Recharts 2.15.4**: Data visualization
- **Lucide React 0.462.0**: Icon library
- **React Hook Form 7.61.1**: Form management

### Development Tools
- **ESLint 9.32.0**: Code linting
- **TypeScript ESLint 8.38.0**: TypeScript-specific linting
- **Vite PWA Plugin 1.1.0**: PWA support

## 📦 Dependencies & Versions

### Production Dependencies
```json
{
  "@hookform/resolvers": "^3.10.0",
  "@radix-ui/*": "^1.x.x - ^2.x.x",
  "@supabase/supabase-js": "^2.84.0",
  "@tanstack/react-query": "^5.83.0",
  "class-variance-authority": "^0.7.1",
  "clsx": "^2.1.1",
  "date-fns": "^3.6.0",
  "lucide-react": "^0.462.0",
  "react": "^18.3.1",
  "react-dom": "^18.3.1",
  "react-hook-form": "^7.61.1",
  "react-router-dom": "^6.30.1",
  "recharts": "^2.15.4",
  "zod": "^3.25.76"
}
```

### Development Dependencies
```json
{
  "@types/node": "^22.16.5",
  "@types/react": "^18.3.23",
  "@types/react-dom": "^18.3.7",
  "@vitejs/plugin-react-swc": "^3.11.0",
  "typescript": "^5.8.3",
  "vite": "^5.4.19",
  "vite-plugin-pwa": "^1.1.0"
}
```

See `package.json` for complete dependency list.

## 🚦 Getting Started

### Prerequisites
- Node.js 18+ and npm (or use [nvm](https://github.com/nvm-sh/nvm))
- Supabase account and project
- Git

### Installation

1. **Clone the repository**
   ```bash
git clone <YOUR_GIT_URL>
   cd family-ledger
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   Create a `.env` file in the root directory:
   ```env
   VITE_SUPABASE_URL=your_supabase_project_url
   VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_anon_key
   ```

4. **Run database migrations**
   ```bash
   # Using Supabase CLI
   supabase db push
   ```
   Or apply migrations manually in your Supabase dashboard:
   - `supabase/migrations/20251125104601_5e6abb9a-f665-4de5-be0c-ce0f0a02ae91.sql`
   - `supabase/migrations/20251126000000_add_budgets_table.sql`
   - `supabase/migrations/20251126000001_update_rls_policies.sql`

5. **Start development server**
   ```bash
npm run dev
```

6. **Build for production**
   ```bash
   npm run build
   ```

## 📁 Project Structure

```
family-ledger/
├── src/
│   ├── components/          # React components
│   │   ├── ui/              # shadcn/ui components
│   │   ├── BudgetForm.tsx   # Budget creation/editing
│   │   ├── BudgetList.tsx   # Budget status dashboard
│   │   ├── BudgetStatus.tsx # Individual budget card
│   │   ├── SpendingRecommendations.tsx # AI recommendations
│   │   └── ...
│   ├── pages/               # Page components
│   │   ├── Index.tsx        # Main dashboard
│   │   ├── Login.tsx        # Authentication
│   │   └── NotFound.tsx     # 404 page
│   ├── lib/                 # Utilities
│   │   ├── supabase.ts     # Database functions
│   │   ├── export.ts       # CSV/PDF export
│   │   └── utils.ts        # Helper functions
│   ├── integrations/       # External services
│   │   └── supabase/       # Supabase client & types
│   └── hooks/              # Custom React hooks
├── supabase/
│   └── migrations/         # Database migrations
└── public/                 # Static assets
```

## 🔐 Security & Privacy

### Data Protection
- **Encryption**: All data in transit is encrypted via HTTPS
- **Database Security**: Row Level Security (RLS) policies ensure users can only access their own data
- **Authentication**: Secure token-based authentication via Supabase Auth
- **Input Validation**: All user inputs validated with Zod schemas

### Privacy Considerations
- User data is stored in Supabase (PostgreSQL)
- No third-party analytics or tracking by default
- Data export allows users to maintain local copies
- RLS policies prevent unauthorized data access

### Compliance
- GDPR-ready architecture (user data isolation, export capabilities)
- No personal data shared with third parties
- Users can delete their accounts and data

## 🗺️ Roadmap & Future Enhancements

### Short-term (Next Release)
- [ ] Historical budget variance reports
- [ ] Enhanced offline mode with local storage sync
- [ ] User onboarding/tutorial flow
- [ ] Multi-currency support
- [ ] Recurring transactions

### Medium-term
- [ ] Mobile app (React Native)
- [ ] Family member permissions and roles
- [ ] Shared budgets for family groups
- [ ] Email notifications for budget alerts
- [ ] Advanced analytics dashboard
- [ ] Budget templates

### Long-term
- [ ] AI-driven financial advice and predictions
- [ ] Integration with banking APIs
- [ ] Bill reminders and scheduling
- [ ] Investment tracking
- [ ] Tax reporting features
- [ ] Multi-language support (localization)
- [ ] Dark mode theme

## ⚠️ Known Limitations & Technical Debt

### Current Limitations
1. **Authentication**: Basic email/password only (no OAuth, 2FA)
2. **Offline Mode**: Limited - requires network for full functionality
3. **Multi-user**: RLS policies are basic; no family group management yet
4. **Currency**: Hardcoded to UGX (Ugandan Shillings)
5. **Data Export**: PDF export uses browser print dialog (not server-side generation)
6. **Budget Reports**: Historical variance reports not yet implemented
7. **Mobile**: Responsive but not native mobile app

### Technical Debt
1. **RLS Policies**: Need refinement for proper multi-user isolation
2. **Error Handling**: Could be more comprehensive with retry logic
3. **Testing**: No unit or integration tests currently
4. **Performance**: Large datasets may need pagination
5. **Type Safety**: Some Supabase types may need regeneration after schema changes
6. **Documentation**: API documentation for custom functions needed

### Migration Notes
- When upgrading, ensure all migrations are applied in order
- Backup data before major updates
- Test RLS policies after authentication changes

## 🧪 Development

### Available Scripts
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run build:dev` - Build in development mode
- `npm run lint` - Run ESLint
- `npm run preview` - Preview production build

### Code Style
- TypeScript strict mode enabled
- ESLint configuration for React and TypeScript
- Prettier formatting (if configured)
- Component-based architecture

## 📝 License

This project is private and proprietary.

## 🤝 Contributing

This is a private project. For issues or feature requests, contact the project maintainer.

## 📞 Support

For questions or support:
- Check the documentation
- Review Supabase documentation for backend issues
- Contact the development team

---

**Built with ❤️ using React, TypeScript, and Supabase**
