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
        DO UPDATE SET ${column} = positions.${column} + EXCLUDED/${column}
        RETURNING *`,
        [userId, marketId, quantity]
    );
    return result.rows[0];
};