import type {Pool, PoolClient} from "pg";

export const createTrade = async (
    db: Pool | PoolClient,
    marketId: number,
    yesOrderId: number,
    noOrderId: number,
    yesPriceCents: number,
    quantity: number
) => {
    const result = await db.query(
        `INSERT INTO trades (market_id, yes_order_id, no_order_id, yes_price_cents, quantity)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *`,
        [marketId, yesOrderId, noOrderId, yesPriceCents, quantity]
    );
    return result.rows[0];
};

export const findTradesByMarket = async (db: Pool | PoolClient, marketId: number) => {
    const result = await db.query(
        `SELECT id, yes_price_cents, 100 - yes_price_cents AS no_price_cents, quantity, created_at
        FROM trades
        WHERE market_id = $1
        ORDER BY id DESC
        LIMIT 50`,
        [marketId]
    );
    return result.rows;
};