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
- **PropMarkets**: User-created binary prediction markets with ZK-verified resolution. Includes structured resolution source fields: resolutionSource (description), resolutionSourceUrl (link), resolutionCriteriaYes (what counts as Yes), resolutionCriteriaNo (what counts as No)
- **PropPositions**: User stakes in prop markets (yes/no sides)
- **PropResolutions**: ZK proof submissions for market resolution. proofData is required (NOT NULL). sourceUrl field for source matching validation. sourceEvidence removed - ZK proof is the evidence
- **PropPayouts**: Winner payouts after market resolution

### Resolution Source Matching
- Market creators must define a resolution source, outcome criteria for both Yes and No, and optionally a source URL when creating a market
- When submitting a resolution proof, the resolver must reference the same source URL (if one was defined)
- Backend validates source URL matching (normalized comparison) before accepting resolution proofs
- Resolution criteria are displayed on market detail pages and in the resolution form so resolvers know exactly what to verify

### Application Flow
1. Guest users are auto-created on first visit (stored in localStorage)
2. Users browse prediction markets on the Prop Markets page
3. Users connect a Stellar wallet to create markets (required)
4. Users navigate to /props/create to define markets with resolution source, criteria, timing (event-based or time-bound with minute-precision datetime), and optionally a source URL
5. Users stake on market outcomes using demo credits
6. Anyone can submit a ZK proof to resolve an open market (must match resolution source)
7. Winners receive proportional payouts from the total pot
8. Portfolio page tracks positions across all markets

### Pages
- `/` - Landing page with hero animation and how-it-works section
- `/props` - Browse and create prediction markets
- `/props/create` - Dedicated page for creating new prediction markets (requires wallet)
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
- @creit-tech/stellar-wallets-kit (v2 beta from JSR) for multi-wallet support
- STELLAR_SECRET_KEY environment variable for testnet master wallet
- Demo credits with $5000 lifetime limit per user for testing

### Wallet Integration (Stellar Wallet Kit v2)
The app uses Stellar Wallet Kit v2 (static API pattern) for multi-wallet support:
- **WalletContext**: Manages wallet state via Kit's `authModal()` - no custom wallet selection modal
- **Supported Wallets**: Freighter (with patched isAvailable), xBull, Albedo, Lobstr, Rabet, Hana, Klever, WalletConnect
- **Freighter Fix**: PatchedFreighterModule extends FreighterModule to also detect via `window.freighterApi` / `window.stellar.isFreighter` since Kit's `isConnected()` check returns false for unconnected extensions
- **WalletConnect**: Included with a public WalletConnect Cloud project ID for testnet
- **Connect Flow**: Header "Connect Wallet" button opens Kit's built-in authModal directly (no intermediary dialog); "Add Funds" button opens DepositModal only when already connected
- **Wallet Required**: Creating markets requires a connected wallet
- **State Persistence**: Wallet address saved to localStorage, Kit events update state automatically

### Crypto Price Integration (CoinGecko)
- **Routes**: `server/crypto-routes.ts` - registered via `registerCryptoRoutes(app)` in routes.ts
- **API**: CoinGecko free public API (no API key required)
- **Supported Coins**: BTC, ETH, XLM, SOL, XRP, ADA, DOGE, DOT, AVAX, LINK
- **Endpoints**:
  - `GET /api/crypto/coins` - list supported coins
  - `GET /api/crypto/prices` - batch price fetch for all coins
  - `GET /api/crypto/price/:coinId` - single coin price with 24h change
  - `POST /api/crypto/create-price-market` - create a prop market tied to a crypto price target
  - `POST /api/crypto/verify-and-resolve/:marketId` - auto-fetch live price from CoinGecko, compare to target, resolve market and distribute payouts
- **Frontend**: `CryptoMarketCreator` component on PropMarkets page shows live prices and quick-create dialog
- **Resolution Flow**: PropMarketDetail detects CoinGecko-linked markets and shows "Verify & Resolve with Live Price" button that auto-fetches price and resolves

### Development Tools
- Replit-specific plugins: vite-plugin-runtime-error-modal, vite-plugin-cartographer, vite-plugin-dev-banner
