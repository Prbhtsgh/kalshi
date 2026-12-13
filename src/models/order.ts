import e from "express";
import type {Pool, PoolClient} from "pg";

type Side = "yes" | "no";
type OrderStatus = "open" | "filled" | "cancelled";

export const createOrder = async(
    db: Pool | PoolClient,
    userId: number,
    marketId: number,
    side: Side,
    priceCents: number,
    quantity: number
) => {
    const result = await db.query(
        `INSERT INTO orders (user_id, market_id, side, price_cents, quantity, remaining_quantity)
        VALUES ($1, $2, $3, $4, $5, $5)
        RETURNING *`,
        [userId, marketId, side, priceCents, quantity]
    );
    return result.rows[0];
};

export const findOrderById = async(
    db: Pool | PoolClient,
    id: number
) => {
    const result = await db.query(`SELECT * FROM orders  WHERE id = $1`, [id]);
    return result.rows[0];
};

export const lockOrderById = async (
    db: PoolClient,
    id: number
) => {
    const result = await db.query(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [id]);
    return result.rows[0];
};

export const findOrdersByUser = async (
    db: Pool | PoolClient,
    userId: number,
    marketId: number | null,
    status: OrderStatus | null
) => {
    const result = await db.query(
        `SELECT * FROM orders
        WHERE user_id = $1
        AND ($2::int IS NULL OR market_id = $2)
        AND ($3::order_status IS NULL OR status = $3)
        ORDER BY id DESC`,
        [userId, marketId, status]
    );
    return result.rows;
};

export const cancelOrder = async(
    db: PoolClient,
    id: number
) => {
    const result = await db.query(
        `UPDATE orders SET status = 'cancelled'
        WHERE id = $1 AND status = 'open'
        RETURNING *`,
        [id]
    );
    return result.rows[0];
};

export const getOrderBook = async(
    db: Pool | PoolClient,
    marketId: number
) => {
    const result = await db.query(
        `SELECT side, price_cents, SUM(remaining_quantity)::int AS quantity
        FROM orders
        WHERE market_id = $1 AND status = 'open'
        GROUP BY side, price_cents
        ORDER BY price_cents DESC`,
        [marketId]
    );
    return result.rows;
};

export const findMatchingOrders = async (
    db: PoolClient,
    marketId: number,
    side: Side,
    minPrice: number
) => {
    const result = await db.query(
        `SELECT id, user_id, price_cents, remaining_quantity
        FROM orders
        WHERE market_id = $1 AND side = $2 AND status = 'open' AND price_cents >= $3
        ORDER BY price_cents DESC, id ASC
        FOR UPDATE`,
        [marketId, side, minPrice]
    );
    return result.rows;
};

export const fillOrder = async(
    db: PoolClient,
    id: number,
    quantity: number
) => {
    const result = await db.query(
        `UPDATE orders
        SET remaining_quantity = remaining_quantity - $2,
        status = CASE WHEN remaining_quantity - $2 = 0
        THEN 'filled'::order_status ELSE status END
        WHERE id = $1
        RETURNING *`,
        [id, quantity]
    );
    return result.rows[0];
};

export const findOpenOrdersByMarket = async (
    db: PoolClient, marketId: number
) => {
    const result = await db.query(
        `SELECT * FROM orders
        WHERE market_id = $1 AND status = 'open'
        FOR UPDATE`,
        [marketId]
    );
    return result.rows;
};