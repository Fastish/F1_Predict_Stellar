# Prophecy Markets - ZK Prediction Market Platform

## Overview

Prophecy Markets is a ZK prediction market platform built on Stellar blockchain for the Stellar ZK Gaming Hackathon. Users create binary prediction markets (prop markets) on any topic - crypto, sports, politics, entertainment, and more. Community members submit zero-knowledge proofs (Noir or RISC Zero) to resolve outcomes and trigger automated payouts on Stellar testnet. The platform features a modern purple/black theme with both light and dark mode support. Wallet connection is required to create markets.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript, bundled with Vite
- **Routing**: Wouter (lightweight React router)
- **State Management**: React Context (ThemeContext, MarketContext, WalletContext) combined with TanStack React Query for server state
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with custom design tokens (CSS variables for theming)
- **Design System**: Inter/DM Sans font, custom purple color palette supporting light/dark modes

### Backend Architecture
- **Runtime**: Node.js with Express
- **Language**: TypeScript (ESM modules)
- **API Style**: RESTful JSON API under `/api/*` routes
- **Build Tool**: esbuild for server bundling, Vite for client

### Data Storage
- **Database**: PostgreSQL via Drizzle ORM
- **Schema Location**: `shared/schema.ts`
- **Migrations**: Drizzle Kit with `db:push` command

### Key Data Models
- **Users**: Account with balance, optional walletAddress for Stellar wallet linking
- **PropMarkets**: User-created binary prediction markets with ZK-verified resolution
- **PropPositions**: User stakes in prop markets (yes/no sides)
- **PropResolutions**: ZK proof submissions for market resolution
- **PropPayouts**: Winner payouts after market resolution

### Application Flow
1. Guest users are auto-created on first visit (stored in localStorage)
2. Users browse prediction markets on the Prop Markets page
3. Users connect a Stellar wallet to create markets (required)
4. Users stake on market outcomes using demo credits
5. Anyone can submit a ZK proof to resolve an open market
6. Winners receive proportional payouts from the total pot
7. Portfolio page tracks positions across all markets

### Pages
- `/` - Landing page with hero animation and how-it-works section
- `/props` - Browse and create prediction markets
- `/props/:id` - Individual market detail with staking and ZK resolution
- `/positions` - User portfolio and position tracking
- `/docs` - Platform documentation and guides
- `/admin` - Admin panel (legacy)

## External Dependencies

### Database
- PostgreSQL (connection via `DATABASE_URL` environment variable)
- Drizzle ORM for type-safe database operations

### UI Libraries
- Radix UI (full primitive suite for accessible components)
- Recharts (for market statistics visualization)

### Stellar/USDC Integration
- @stellar/stellar-sdk for Stellar network operations
- @creit-tech/stellar-wallets-kit for multi-wallet support (Freighter, xBull, Albedo, Lobstr, Rabet, Hana, Klever)
- STELLAR_SECRET_KEY environment variable for testnet master wallet
- Demo credits with $5000 lifetime limit per user for testing

### Wallet Integration (Stellar Wallet Kit)
The app uses Stellar Wallet Kit for multi-wallet support:
- **WalletContext**: Manages wallet state, connection, disconnection, and transaction signing
- **Supported Wallets**: xBull, Albedo, Freighter, Rabet, Lobstr, Hana, Klever
- **Wallet Required**: Creating markets requires a connected wallet
- **State Persistence**: Wallet address saved to localStorage, restored on page load

### Development Tools
- Replit-specific plugins: vite-plugin-runtime-error-modal, vite-plugin-cartographer, vite-plugin-dev-banner
