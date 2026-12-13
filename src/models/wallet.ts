import type {Pool, PoolClient} from "pg";
type TransactionType = "deposit" | "order_hold" | "order_release" | "trade" | "payout";

export const createWallet = async (
    db: Pool | PoolClient,
    userId: number
) => {
    const result = await db.query(
        `INSERT INTO wallets (user_id)
        VALUES ($1)
        RETURNING user_id, available_cents, held_cents`,
        [userId]
    );
    return result.rows[0];
};

export const findWalletByUserId = async (
    db: Pool | PoolClient,
    userId: number
) => {
    const result = await db.query(
        `SELECT available_cents, held_cents
        FROM wallets
        WHERE user_id = $1`,
        [userId]
    );
    return result.rows[0];
};

export const addAvailable = async (
    db: Pool | PoolClient,
    userId: number,
    cents: number
) => {
    const result = await db.query(
        `UPDATE wallets
        SET available_cents = available_cents + $2
        WHERE user_id = $1
        RETURNING available_cents, held_cents`,
        [userId, cents]
    );
    return result.rows[0];
};  

export const createWalletTransaction = async(
    db: Pool | PoolClient,
    userId: number,
    type: TransactionType,
    availableChange: number,
    heldChange: number,
    refs: {orderId?: number; tradeId?: number; marketId?: number} = {}
) => {
    const results = await db.query(
        `INSERT INTO wallet_transactions
        (user_id, type, available_change_cents, held_change_cents, order_id, trade_id, market_id)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING id, type, available_change_cents, held_change_cents, order_id, trade_id, market_id, created_at`,
        [userId, type, availableChange, heldChange, refs.orderId ?? null, refs.tradeId ?? null, refs.marketId ?? null]
    );
    return results.rows[0];
};

export const findTransactionsByUserId = async(
    db: Pool | PoolClient,
    userId: number,
    limit: number,
    cursor: number | null
) => {
    const result = await db.query(
        `SELECT id, type, available_change_cents, held_change_cents, order_id, trade_id, market_id, created_at
        FROM wallet_transactions
        WHERE user_id = $1
        AND ($2::int IS NULL OR id < $2)
        ORDER BY id DESC
        LIMIT $3`,
        [userId, cursor, limit + 1]
    );
    return result.rows;
};

export const holdCents = async (
    db: Pool |  PoolClient,
    userId: number,
    cents: number
) => {
    const result = await db.query(
        `UPDATE wallets
        SET available_cents = available_cents - $2,
        held_cents = held_cents + $2
        WHERE user_id = $1
        RETURNING available_cents, held_cents`,
        [userId, cents]
    );
    return result.rows[0];
};

export const releaseCents = async (
    db: Pool | PoolClient,
    userId: number,
    cents: number
) => {
    const result = await db.query(
        `UPDATE wallets
        SET available_cents = available_cents + $2,
        held_cents = held_cents - $2
        WHERE user_id = $1
        RETURNING available_cents, held_cents`,
        [userId, cents]
    );
    return result.rows[0];
};

export const spendHeld = async (
    db: Pool | PoolClient,
    userId: number,
    heldCents: number,
    refundCents: number
) => {
    const result = await db.query(
        `UPDATE wallets
        SET held_cents = held_cents - $2,
        available_cents = available_cents + $3
        WHERE user_id = $1
        RETURNING available_cents, held_cents`,
        [userId, heldCents, refundCents]
    );
    return result.rows[0];
};

