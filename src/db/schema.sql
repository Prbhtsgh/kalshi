CREATE TABLE users (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username VARCHAR(15) NOT NULL UNIQUE,
    email VARCHAR (254) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    is_admin BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE wallets (
    user_id INTEGER PRIMARY KEY REFERENCES users(id),
    available_cents INTEGER NOT NULL DEFAULT 0 CHECK (avilable_cents >= 0),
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

CREATE TABLE orders (

);

CREATE TABLE trades (

);

CREATE TABLE positions (

);