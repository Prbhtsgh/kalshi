# Kalshi Backend

A REST API for a Kalshi-style prediction market, built with Bun, Express, and PostgreSQL. Users trade YES/NO contracts on real-world questions with play money. Orders are matched in an order book, and winning contracts pay out 100¢ each when a market settles.

## Tech Stack

- **Runtime:** [Bun](https://bun.sh)
- **Language:** TypeScript
- **Framework:** Express 5
- **Database:** PostgreSQL (hosted on [Neon](https://neon.tech)), queried with raw SQL via `pg`
- **Auth:** JWT (`jsonwebtoken`) with passwords hashed using Argon2id (`Bun.password`)

## Features

- Signup and login with hashed passwords and JWT authentication
- Wallet with play-money deposits and a full transaction history
- Admin-only market creation, closing, and settlement
- YES/NO limit orders with an order book
- Matching engine (best price first, then oldest order first) with partial fills
- Trades and per-user positions
- Settlement that pays 100¢ per winning contract, exactly once
- Cursor-based pagination for transaction history

## How a Market Works

- Every market is a yes/no question, such as "Will it rain in Delhi on 18 Dec 2026?"
- One YES contract and one NO contract together always cost 100¢
- Two orders match when the YES price plus the NO price is 100¢ or more
- The older order keeps its price; the newer order pays `100 - that price`
- If the newer order offered more than it pays, the difference is refunded straight away
- When the market settles, each winning contract pays 100¢

### Example

1. Neha has two waiting orders: 5 NO at 40¢ and 8 NO at 30¢
2. Rahul bids for 10 YES at 65¢, so his wallet holds 650¢
3. 65 + 40 ≥ 100, so 5 contracts match. Neha's order is older, so she pays 40¢ and Rahul pays 60¢
4. Rahul gets 5 × 5¢ = 25¢ back, since he offered 65¢ but paid 60¢
5. 65 + 30 < 100, so nothing else matches. Rahul's other 5 YES wait in the order book

## Architecture

```
route → service → model → PostgreSQL
```

| Layer | Job |
|---|---|
| Routes | Validate the request and send the response. No SQL. |
| Services | Business rules and transactions. Never touch `req` or `res`. |
| Models | One SQL query each. Accept a pool or a transaction client. |

The matching logic (`services/matching.ts`) is a pure function with no database or Express code, so it can be tested on its own.

## Project Structure

```
src/
├── db/
│   ├── index.ts              # Connection pool and transaction helper
│   └── schema.sql            # Tables, enums, constraints, and indexes
├── middlewares/
│   ├── auth.middleware.ts    # JWT verification
│   └── admin.middleware.ts   # Admin-only access
├── models/                   # SQL queries, one file per table
├── services/                 # Business logic and transactions
│   └── matching.ts           # Pure order-matching logic
├── routes/                   # Express routers, one file per resource
├── utils/
│   ├── AppError.ts           # Errors that carry an HTTP status
│   └── parseId.ts            # Shared id validation
├── app.ts                    # Express app, routers, and error handling
└── index.ts                  # Entry point: connects to the DB and starts the server
```

## Database Design

| Table | Purpose |
|---|---|
| `users` | Accounts, including an `is_admin` flag |
| `wallets` | Available and held balance per user |
| `wallet_transactions` | Insert-only history of every balance change |
| `markets` | Questions, status, and final result |
| `orders` | YES/NO orders; open orders form the order book |
| `trades` | One row per match between a YES order and a NO order |
| `positions` | How many YES and NO contracts each user owns per market |

## Design Decisions

- **Money is stored as whole cents** (integers), never floating-point numbers.
- **Every money change runs inside one database transaction.** Holding money, saving an order, matching, and updating positions either all happen or none do.
- **The database enforces the rules too.** `CHECK` constraints stop balances from going negative, prices outside 1–99, and inconsistent order or market states.
- **No double spending.** Balances are changed with a single `UPDATE ... SET available_cents = available_cents - $2`, so Postgres locks the row and two requests can't spend the same money.
- **One matcher per market at a time.** Order placement takes a per-market advisory lock (`pg_advisory_xact_lock`), so two orders can't match against the same resting order.
- **Markets can't close mid-order.** Orders lock the market with `FOR SHARE`, and closing needs `FOR UPDATE`.
- **Settlement pays out exactly once.** The market row is locked and its status checked before paying.
- **Money adds up.** Every balance change is recorded in `wallet_transactions`, and total balances always equal total deposits plus or minus settled gains and losses.
- **Self-trade prevention: cancel resting.** If a new order would match one of the same user's own resting orders, that resting order is cancelled and its held money released. Matching continues against other users' orders, so valid fills still happen. Own orders the new order never reaches are left alone. The cancelled ids are returned as `self_trade_cancelled`.

## Getting Started

### Prerequisites

- [Bun](https://bun.sh) installed
- A PostgreSQL database (for example, a free [Neon](https://neon.tech) project)

### 1. Clone and install

```bash
git clone https://github.com/Prbhtsgh/kalshi.git
cd kalshi
bun install
```

### 2. Set up environment variables

Create a `.env` file in the project root:

```env
PORT=8000
DATABASE_URL=postgresql://user:password@host/dbname?sslmode=verify-full
JWT_SECRET=your-long-random-secret
```

Generate a secret with `openssl rand -hex 32`. Bun loads `.env` automatically.

### 3. Create the tables

Run `src/db/schema.sql` against your database (for example, in the Neon SQL editor or with `psql`).

### 4. Make an admin

Sign up through the API, then run:

```sql
UPDATE users SET is_admin = true WHERE username = 'your_username';
```

Nobody can become an admin through the API.

### 5. Start the server

```bash
bun run dev
```

The API runs at `http://localhost:8000`.

## API Overview

All endpoints are prefixed with `/api/v1`. Protected endpoints need the header:

```
Authorization: Bearer <token>
```

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/auth/signup` | Public | Create an account and an empty wallet |
| POST | `/auth/login` | Public | Log in and receive a JWT |
| GET | `/auth/me` | User | Get the logged-in user |
| GET | `/wallet` | User | Get your balance |
| POST | `/wallet/deposit` | User | Add play money |
| GET | `/wallet/transactions` | User | Your transaction history (paginated) |
| POST | `/markets` | Admin | Create a market |
| GET | `/markets` | Public | List markets, optionally by `?status=` |
| GET | `/markets/:id` | Public | Get a market |
| GET | `/markets/:id/orderbook` | Public | Open orders grouped by price |
| GET | `/markets/:id/trades` | Public | Latest 50 trades |
| POST | `/markets/:id/close` | Admin | Stop trading and cancel open orders |
| POST | `/markets/:id/settle` | Admin | Set the result and pay the winners |
| POST | `/orders` | User | Place an order (matches straight away if it can) |
| GET | `/orders` | User | Your orders, optionally by `?market_id=` and `?status=` |
| GET | `/orders/:id` | User | One of your orders |
| POST | `/orders/:id/cancel` | User | Cancel the unfilled part of an order |
| GET | `/positions` | User | Contracts you own |

### Status Codes

| Code | Meaning |
|---|---|
| 200 | OK |
| 201 | Created |
| 400 | Invalid input |
| 401 | Missing, invalid, or expired token, or wrong credentials |
| 403 | Logged in but not allowed (admin only) |
| 404 | Not found |
| 409 | Valid request, but the current state doesn't allow it (duplicate, not enough money, market not open) |
| 500 | Server error |