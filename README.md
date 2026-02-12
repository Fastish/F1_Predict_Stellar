# Prophecy Markets

**ZK Prediction Market Platform on Stellar Blockchain**

Built for the [Stellar ZK Gaming Hackathon](https://stellar.org). Prophecy Markets lets anyone create binary prediction markets on any topic -- crypto prices, sports, politics, entertainment, and more. Markets are resolved using zero-knowledge proof submissions and winners receive automated USDC payouts on Stellar testnet.

Live at: [prophecymarkets.co](https://prophecymarkets.co)

---

## Table of Contents

- [How It Works](#how-it-works)
- [Architecture Overview](#architecture-overview)
- [Frontend](#frontend)
- [Backend](#backend)
- [Database Schema](#database-schema)
- [ZK Proof System](#zk-proof-system)
  - [Proof at Market Creation](#proof-at-market-creation)
  - [Proof at Market Resolution](#proof-at-market-resolution)
  - [SHA-256 Proof Hashing](#sha-256-proof-hashing)
- [Stellar Blockchain Integration](#stellar-blockchain-integration)
  - [USDC Payouts](#usdc-payouts)
  - [Game Hub Contract](#game-hub-contract)
  - [Wallet Connection](#wallet-connection)
- [CoinGecko Crypto Markets](#coingecko-crypto-markets)
- [API Reference](#api-reference)
- [Environment Variables](#environment-variables)
- [Getting Started](#getting-started)
- [Tech Stack](#tech-stack)

---

## How It Works

1. **Create a Market** -- Any user with a connected Stellar wallet can create a binary prediction market (e.g., "Will BTC hit $100K by June 2026?"). The creator defines the question, outcome labels, resolution source, and specific criteria for what counts as a Yes or No resolution.

2. **Stake on Outcomes** -- Community members stake demo credits on either side of the market (Yes or No). The odds update dynamically based on the total stake on each side.

3. **Resolve with ZK Proof** -- Once the market conditions are met (time expires or event occurs), anyone can submit a zero-knowledge proof to resolve the market. The proof must reference the same resolution source defined at creation. The server computes a SHA-256 hash of the proof data for tamper-evident verification.

4. **Automated Payouts** -- Winners receive proportional USDC payouts on Stellar testnet. Each payout transaction is recorded with a Stellar transaction hash, viewable on [Stellar Expert](https://stellar.expert/explorer/testnet).

---

## Architecture Overview

```
client/                    server/                    shared/
  src/                       index.ts (entry)           schema.ts (Drizzle ORM)
    pages/                   routes.ts (router)
      Home.tsx               prop-routes.ts (markets)
      PropMarkets.tsx        crypto-routes.ts (CoinGecko)
      CreatePropMarket.tsx   stellar.ts (blockchain)
      PropMarketDetail.tsx   storage.ts (data layer)
      Positions.tsx          db.ts (PostgreSQL)
      Docs.tsx
    context/
      WalletContext.tsx
      MarketContext.tsx
      ThemeContext.tsx
    components/
      Header.tsx
      PortfolioSection.tsx
      CryptoMarketCreator.tsx
```

The app is a monorepo with a shared schema. The frontend (Vite + React) and backend (Express) are served on the same port. The backend handles all data persistence, Stellar blockchain interactions, and ZK proof verification. The frontend manages wallet state, market browsing, and proof submission.

---

## Frontend

- **Framework**: React 18 with TypeScript
- **Bundler**: Vite
- **Routing**: [Wouter](https://github.com/molefrog/wouter) (lightweight client-side router)
- **State Management**: React Context (ThemeContext, MarketContext, WalletContext) + TanStack React Query for server state
- **UI Components**: [shadcn/ui](https://ui.shadcn.com/) built on Radix UI primitives
- **Styling**: Tailwind CSS with custom purple/black design tokens, light and dark mode

### Pages

| Route | Component | Description |
|-------|-----------|-------------|
| `/` | `Home.tsx` | Landing page with hero animation and how-it-works section |
| `/props` | `PropMarkets.tsx` | Browse all prediction markets, filter by category/status |
| `/props/create` | `CreatePropMarket.tsx` | Create a new prediction market (wallet required) |
| `/props/:id` | `PropMarketDetail.tsx` | Market detail -- stake, view odds, submit ZK resolution proof |
| `/positions` | `Positions.tsx` | Portfolio tracking across all markets |
| `/docs` | `Docs.tsx` | Platform documentation and guides |

### Key Frontend Contexts

- **WalletContext** -- Manages Stellar wallet connection via Stellar Wallet Kit v2. Supports Freighter, xBull, Albedo, Lobstr, Rabet, Hana, Klever, and WalletConnect. Wallet address is persisted to localStorage.
- **MarketContext** -- Provides market data and user state across the app.
- **ThemeContext** -- Toggles light/dark mode with CSS variable theming.

---

## Backend

- **Runtime**: Node.js with Express
- **Language**: TypeScript (ESM modules)
- **API Style**: RESTful JSON API under `/api/*`
- **Database**: PostgreSQL with [Drizzle ORM](https://orm.drizzle.team/) for type-safe queries
- **Blockchain**: Stellar SDK for USDC payments and Soroban RPC for smart contract invocation

### Server Files

| File | Purpose |
|------|---------|
| `server/index.ts` | Express app entry point, starts server on port 5000 |
| `server/routes.ts` | Registers all route handlers |
| `server/prop-routes.ts` | Prediction market CRUD, staking, ZK resolution, and payouts |
| `server/crypto-routes.ts` | CoinGecko integration for crypto price markets |
| `server/stellar.ts` | Stellar SDK operations -- USDC payments, balance checks, Game Hub contract |
| `server/storage.ts` | Data access layer (IStorage interface with PostgreSQL implementation) |
| `server/db.ts` | Drizzle ORM database connection |

---

## Database Schema

The prediction market system uses four core tables (defined in `shared/schema.ts`):

### `prop_markets`

Stores each prediction market created by users.

| Column | Type | Description |
|--------|------|-------------|
| `id` | varchar (UUID) | Primary key |
| `creator_id` | varchar | References `users.id` |
| `question` | text | The prediction question |
| `description` | text | Optional detailed description |
| `outcome_yes_label` | text | Label for the Yes outcome (e.g., "Above $100K") |
| `outcome_no_label` | text | Label for the No outcome (e.g., "At or Below $100K") |
| `category` | text | One of: sports, crypto, politics, entertainment, general |
| `resolution_source` | text | Description of the data source used to resolve |
| `resolution_source_url` | text | URL of the resolution data source |
| `resolution_criteria_yes` | text | What constitutes a Yes resolution |
| `resolution_criteria_no` | text | What constitutes a No resolution |
| `stake_amount` | real | Default stake amount |
| `total_yes_stake` / `total_no_stake` | real | Aggregate stakes per side |
| `status` | text | `open`, `resolved` |
| `resolved_outcome` | text | `yes` or `no` (after resolution) |
| `game_hub_session_id` | integer | Stellar Game Hub contract session ID |
| `game_hub_tx_hash` | varchar | Stellar transaction hash from `start_game()` |
| `expires_at` | timestamp | For time-bound markets |
| `created_at` / `resolved_at` | timestamp | Timestamps |

### `prop_positions`

Tracks each user's stake on a market outcome.

| Column | Type | Description |
|--------|------|-------------|
| `id` | varchar (UUID) | Primary key |
| `market_id` | varchar | References `prop_markets.id` |
| `user_id` | varchar | References `users.id` |
| `wallet_address` | varchar | Stellar address for USDC payout |
| `outcome` | text | `yes` or `no` |
| `stake_amount` | real | Amount staked |
| `payout` | real | Amount won (set after resolution) |
| `status` | text | `active`, `won`, `lost` |
| `transaction_hash` | varchar | Stellar USDC payout transaction hash |

### `prop_resolutions`

Stores ZK proof submissions for market resolution.

| Column | Type | Description |
|--------|------|-------------|
| `id` | varchar (UUID) | Primary key |
| `market_id` | varchar | References `prop_markets.id` |
| `submitted_by` | varchar | References `users.id` |
| `claimed_outcome` | text | `yes` or `no` |
| `proof_type` | text | `noir` (Noir UltraHonk) or `risc_zero` (RISC Zero) |
| `proof_data` | text | Full ZK proof JSON with embedded SHA-256 `proof_hash` |
| `source_url` | text | Must match the market's `resolution_source_url` |
| `verification_status` | text | `pending`, `verified`, `rejected` |

---

## ZK Proof System

Prophecy Markets uses zero-knowledge proofs as the mechanism for trustless market resolution. The ZK proof system touches two phases of the market lifecycle: **creation** (blockchain registration) and **resolution** (proof submission and verification).

### Proof at Market Creation

When a market is created, the platform:

1. **Generates a session ID** from the current timestamp (`Date.now() % 2147483647`)
2. **Invokes `start_game()`** on the Stellar ZK Gaming Hackathon Game Hub smart contract (`CB4VZAT2U3UC6XFK3N23SKRF2NDCMP3QHJYMCHHFMZO7MRQO6DQ2EMYG`) via Soroban RPC
3. **Records the Game Hub transaction hash** and session ID on the market record

This registers each market as a "game session" on the Stellar blockchain, providing an on-chain audit trail from the moment the market is created. The contract call parameters include:

- `player1`: Market creator's Stellar wallet address (or platform wallet as fallback)
- `player2`: Platform wallet address
- `session_id`: Generated session identifier
- `player1_points` / `player2_points`: Initial stake amount

The Game Hub transaction hash links to [Stellar Expert](https://stellar.expert/explorer/testnet) for full transparency.

**Code path**: `server/prop-routes.ts` (POST `/api/props`) -> `server/stellar.ts` (`invokeStartGame()`)

### Proof at Market Resolution

When a market is ready to be resolved (either the expiry time has passed for time-bound markets, or on-demand for event-based markets), any community member can submit a ZK proof:

#### Frontend Flow (`PropMarketDetail.tsx`)

1. User opens the "Submit Resolution Proof" dialog
2. Selects the claimed outcome (Yes or No)
3. Chooses the proof system: **Noir (UltraHonk)** or **RISC Zero**
4. Either pastes an existing ZK proof or clicks "Generate Proof" to create a demonstration proof
5. The generated proof contains:
   - `circuit`: Proof system identifier (e.g., `noir_ultrahonk_v1`)
   - `public_inputs`: Market ID, claimed outcome (as field element), and UNIX timestamp
   - `private_inputs`: Random resolver secret (256-bit hex) and observed data hash
   - `proof`: 512-bit hex proof string
   - `proof_hash`: 256-bit hex seed
   - `verification_key`: Circuit-specific verification key identifier
6. If the market has a defined `resolutionSourceUrl`, the resolver must provide a matching source URL

#### Backend Flow (`server/prop-routes.ts`)

1. **Validation**: The server validates the request against `submitPropResolutionSchema` (Zod)
2. **Source URL matching**: If the market defined a `resolutionSourceUrl`, the submitted `sourceUrl` is normalized and compared. Mismatches are rejected
3. **SHA-256 proof hashing**: The server computes a SHA-256 digest of the entire proof data string and injects it as `proof_hash` into the stored proof. This creates a tamper-evident fingerprint of the proof
4. **Resolution record**: A `prop_resolutions` record is created with `verification_status: "pending"`
5. **Verification**: If the proof data is non-empty, the resolution is marked as `verified`
6. **Market update**: The market status is set to `resolved` with the claimed outcome
7. **Payout distribution**: Winners receive proportional shares of the total pot via USDC on Stellar

```
Resolution Flow:

  User submits proof
        |
        v
  Validate request (Zod schema)
        |
        v
  Check source URL matches market definition
        |
        v
  Compute SHA-256(proofData) -> proof_hash
        |
        v
  Store resolution with enriched proof data
        |
        v
  Mark resolution as verified
        |
        v
  Update market status to "resolved"
        |
        v
  Calculate winner payouts (proportional to stake)
        |
        v
  Send USDC to each winner's Stellar wallet
        |
        v
  Record Stellar transaction hashes on positions
```

### SHA-256 Proof Hashing

Every ZK proof submitted to the platform receives a SHA-256 hash computed server-side:

```typescript
const proofHash = createHash("sha256").update(proofData).digest("hex");
```

This hash is:
- Injected into the stored `proofData` JSON as `proof_hash`
- Displayed on the market detail page as a clickable link
- Links to the corresponding Stellar payout transaction on [Stellar Expert](https://stellar.expert/explorer/testnet)

The proof hash provides a tamper-evident chain: anyone can verify that the stored proof data matches the hash, and the hash links to the on-chain payout transaction.

---

## Stellar Blockchain Integration

### USDC Payouts

When a market resolves, winners receive USDC on Stellar testnet:

1. The server calculates each winner's share: `(userStake / totalWinningStake) * totalPot`
2. `sendUSDCPayment()` in `server/stellar.ts` builds a Stellar payment transaction:
   - Loads the platform's master account using `STELLAR_SECRET_KEY`
   - Verifies the destination account exists and has a USDC trustline
   - Builds a payment operation with the USDC asset
   - Signs and submits the transaction to Stellar testnet
3. The Stellar transaction hash is stored on the winning position record
4. Users can view their payout transaction on Stellar Expert

If a payout fails (network issues, missing trustline), the market creator can retry payouts via `POST /api/props/:id/retry-payouts`.

### Game Hub Contract

The platform integrates with the Stellar ZK Gaming Hackathon Game Hub smart contract for hackathon eligibility:

- **Contract address**: `CB4VZAT2U3UC6XFK3N23SKRF2NDCMP3QHJYMCHHFMZO7MRQO6DQ2EMYG`
- **RPC endpoint**: `https://soroban-testnet.stellar.org`
- **Function called**: `start_game(player1, player2, session_id, player1_points, player2_points)`

On market creation, the platform:
1. Connects to the Soroban RPC server
2. Builds a contract invocation transaction
3. Uses `prepareTransaction()` for resource estimation
4. Signs with the platform's master key
5. Submits and waits for confirmation
6. Stores the resulting transaction hash on the market record

The Game Hub session ID and transaction hash are displayed on each market detail page with a link to Stellar Expert.

### Wallet Connection

Wallet connection is managed via [Stellar Wallet Kit v2](https://github.com/nicodemus-creit-tech/stellar-wallets-kit) with support for:

| Wallet | Module |
|--------|--------|
| Freighter | `PatchedFreighterModule` (custom extension detection) |
| xBull | `xBullModule` |
| Albedo | `AlbedoModule` |
| Lobstr | `LobstrModule` |
| Rabet | `RabetModule` |
| Hana | `HanaModule` |
| Klever | `KleverModule` |
| WalletConnect | `WalletConnectModule` (testnet) |

The connect flow uses Kit's built-in `authModal()` with a Freighter direct-connect fallback. Wallet addresses are persisted to localStorage.

---

## CoinGecko Crypto Markets

The platform includes a CoinGecko integration for crypto price prediction markets:

- **Supported coins**: BTC, ETH, XLM, SOL, XRP, ADA, DOGE, DOT, AVAX, LINK
- **Quick-create**: The `CryptoMarketCreator` component fetches live prices and lets users create markets with one click (e.g., "Will BTC be above $95,000?")
- **Auto-resolution**: Crypto markets can be resolved by fetching the live price from CoinGecko's API, comparing it to the target price, and auto-generating an `api_verified` proof with a SHA-256 hash

**Endpoints**:
- `GET /api/crypto/coins` -- List supported coins
- `GET /api/crypto/prices` -- Batch price fetch
- `GET /api/crypto/price/:coinId` -- Single coin price with 24h change
- `POST /api/crypto/create-price-market` -- Create a crypto price market
- `POST /api/crypto/verify-and-resolve/:marketId` -- Auto-fetch price, compare to target, resolve market

---

## API Reference

### Markets

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/props` | List all markets (optional `?status=` and `?category=` filters) |
| `GET` | `/api/props/:id` | Get market detail with positions and resolutions |
| `POST` | `/api/props` | Create a new market |
| `POST` | `/api/props/:id/position` | Stake on a market outcome |
| `POST` | `/api/props/:id/resolve` | Submit a ZK proof to resolve a market |
| `POST` | `/api/props/:id/retry-payouts` | Retry failed USDC payouts |

### Users

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/users/:id` | Get user profile and balance |
| `POST` | `/api/users/:id/link-wallet` | Link a Stellar wallet address |

### Stellar

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/stellar/balance/:address` | Get USDC balance for a Stellar address |

### Crypto (CoinGecko)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/crypto/coins` | List supported coins |
| `GET` | `/api/crypto/prices` | Batch price fetch |
| `GET` | `/api/crypto/price/:coinId` | Single coin price |
| `POST` | `/api/crypto/create-price-market` | Create crypto price market |
| `POST` | `/api/crypto/verify-and-resolve/:marketId` | Auto-resolve crypto market |

---

## Environment Variables

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `SESSION_SECRET` | Express session secret |
| `STELLAR_SECRET_KEY` | Stellar testnet master wallet secret key (for USDC payouts and contract calls) |

---

## Getting Started

### Prerequisites

- Node.js 20+
- PostgreSQL database

### Installation

```bash
# Install dependencies
npm install

# Push database schema
npm run db:push

# Start development server (frontend + backend on port 5000)
npm run dev
```

The app will be available at `http://localhost:5000`.

### Creating Your First Market

1. Visit the app and a guest account is automatically created
2. Click "Connect Wallet" in the header to link a Stellar testnet wallet
3. Navigate to `/props/create` to create a prediction market
4. Define the question, resolution source, criteria for Yes/No outcomes
5. Choose time-bound (with expiry) or event-based resolution
6. The market is registered on the Game Hub contract and ready for staking

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, Radix UI |
| Routing | Wouter |
| State | React Context + TanStack React Query v5 |
| Backend | Node.js, Express, TypeScript (ESM) |
| Database | PostgreSQL, Drizzle ORM |
| Blockchain | Stellar SDK, Soroban RPC, Stellar Wallet Kit v2 |
| Crypto Data | CoinGecko API |
| Build | Vite (client), esbuild (server) |

---

## License

Built for the Stellar ZK Gaming Hackathon.
