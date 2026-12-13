import type {Pool, PoolClient} from "pg";

export const createWallet = async (
    db: Pool | PoolClient,
    userId: number
) => {
    const result = await db.query(
        `INSERT INTO wallets(user_id)
        VALUES ($1)
        RETURNING user_id, available_cents, held_cents`,
        [userId]
    );
    return result.rows[0];
};

