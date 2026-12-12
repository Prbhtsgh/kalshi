import type {Pool, PoolClient} from "pg";

export const createUser = async(
    db: Pool | PoolClient,
    username: string,
    email: string,
    passwordHash: string,
) => {
    const result = await db.query(
        `INSERT INTO users (username, email, password_hash)
        VALUES ($1, $2, $3)
        RETURNING id, username, email, is_admin, created_at`,
        [username, email, passwordHash]
    );
    return result.rows[0];
};

export const findByUsername = async (
    db: Pool | PoolClient,
    username: string
) => {
    const result = await db.query(
        `SELECT id, username, email, password_hash, is_admin, created_at
        FROM users
        WHERE username = $1`,
        [username]
    );
    return result.rows[0];
};

export const findByUserId = async (
    db: Pool | PoolClient,
    id: number
) => {
    const result = await db.query(
        `SELECT id, username, email, is_admin, created_at
        FROM users
        WHERE id = $1`,
        [id]
    );
    return result.rows[0];
};