CREATE TABLE users (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username VARCHAR(15) NOT NULL UNIQUE,
    email VARCHAR (254) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    is_admin BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE wallets (
    user_id INTEGER PRIMARY KEY REFERENCES users(id),
    available_cents INTEGER NOT NULL DEFAULT 0 CHECK (available_cents >= 0),
    held_cents INTEGER NOT NULL DEFAULT 0 CHECK (held_cents >= 0)
);

CREATE TYPE market_status AS ENUM ('open', 'closed', 'settled');
CREATE TYPE side AS ENUM ('yes', 'no');

CREATE TABLE markets (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    question VARCHAR(200) NOT NULL CHECK (length(trim(question)) > 0),
    description TEXT,
    status market_status NOT NULL DEFAULT 'open',
    result side,
    closes_at TIMESTAMPTZ NOT NULL,
    created_by INTEGER NOT NULL REFERENCES users(id),
    settled_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (
        (status = 'settled' AND result IS NOT NULL AND settled_at IS NOT NULL)
        OR
        (status <> 'settled' AND result IS NULL AND settled_at IS NULL)
    )
);

CREATE TYPE order_status AS ENUM ('open', 'filled', 'cancelled');

CREATE TABLE orders (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    market_id INTEGER NOT NULL REFERENCES markets(id),
    side side NOT NULL,
    price_cents INTEGER NOT NULL CHECK (price_cents BETWEEN 1 AND 99),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    remaining_quantity INTEGER NOT NULL CHECK (remaining_quantity BETWEEN 0 AND quantity),
    status order_status NOT NULL DEFAULT 'open',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK ((status = 'filled') = (remaining_quantity = 0))
);

CREATE INDEX orders_book_idx ON orders (market_id, side, price_cents DESC, id) WHERE status = 'open';
CREATE INDEX orders_user_idx ON orders (user_id);

CREATE TABLE trades (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    market_id INTEGER NOT NULL REFERENCES markets(id),
    yes_order_id INTEGER NOT NULL REFERENCES orders(id),
    no_order_id INTEGER NOT NULL REFERENCES orders(id),
    yes_price_cents INTEGER NOT NULL CHECK (yes_price_cents BETWEEN 1 AND 99),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (yes_order_id <> no_order_id)
);

CREATE INDEX trades_market_idx ON trades (market_id, id DESC);
CREATE INDEX trades_yes_order_idx ON trades (yes_order_id);
CREATE INDEX trades_no_order_idx ON trades (no_order_id);

CREATE TABLE positions (
    user_id INTEGER NOT NULL REFERENCES users(id),
    market_id INTEGER NOT NULL REFERENCES markets(id),
    yes_quantity INTEGER NOT NULL DEFAULT 0 CHECK (yes_quantity >= 0),
    no_quantity INTEGER NOT NULL DEFAULT 0 CHECK (no_quantity >= 0),
    PRIMARY KEY (user_id, market_id)
);

CREATE INDEX positions_market_idx ON positions (market_id);

CREATE TYPE transaction_type AS ENUM ('deposit', 'order_hold', 'order_release', 'trade', 'payout');

CREATE TABLE wallet_transactions (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    type transactions_type NOT NULL,
    available_change_cents INTEGER NOT NULL DEFAULT 0,
    held_change_cents INTEGER NOT NULL DEFAULT 0,
    order_id INTEGER REFERENCES orders(id),
    trade_id INTEGER REFERENCES trades(id),
    market_id INTEGER REFERENCES markets(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (available_change_cents <> 0 OR held_change_cents <> 0)
);

CREATE INDEX wallet_transactions_user_idx ON wallet_transactions (user_id, id DESC);