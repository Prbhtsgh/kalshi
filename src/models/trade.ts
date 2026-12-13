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
}