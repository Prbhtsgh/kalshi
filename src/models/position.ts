import type {Pool, PoolClient} from "pg";

export const addPosition = async (
    db: Pool | PoolClient,
    userId: number,
    marketId: number,
    side: "yes" | "no",
    quantity: number
) => {
    const column = side === "yes" ? "yes_quantity" : "no_quantity";
    const result = await db.query(
        `INSERT INTO positions (user_id, market_id, ${column})
        VALUES ($1, $2, $3)
        ON CONFLICT (user_id, market_id)
        DO UPDATE SET ${column} = positions.${column} + EXCLUDED.${column}
        RETURNING *`,
        [userId, marketId, quantity]
    );
    return result.rows[0];
};

export const findPositionsByUser = async (db: Pool | PoolClient, userId: number) => {
    const result = await db.query(
        `SELECT p.market_id, m.question, m.status AS market_status, m.result,
        p.yes_quantity, p.no_quantity
        FROM positions p
        JOIN markets m ON m.id = p.market_id
        WHERE p.user_id = $1
        ORDER BY p.market_id DESC`,
        [userId]
    );
    return result.rows;
};

export const findPositionsByMarket = async(db: PoolClient, marketId: number) => {
    const result = await db.query(
        `SELECT user_id, yes_quantity, no_quantity
        FROM positions
        WHERE market_id = $1
        FOR UPDATE`,
        [marketId]
    );
    return result.rows;
};