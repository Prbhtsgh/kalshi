import e from "express";
import type {Pool, PoolClient} from "pg";
import type { StringMappingType } from "typescript/unstable/sync";

type MarketStatus = "open" | "closed" | "settled";

export const createMarket = async (
    db: Pool | PoolClient,
    question: string,
    description: string | null,
    closesAt: string,
    createdBy: number
) => {
    const result = await db.query(
        `INSERT INTO markets (question, description, closes_at, created_by)
        VALUES ($1, $2, $3, $4)
        RETURNING *`,
        [question, description, closesAt, createdBy]
    );
    return result.rows[0];
};

export const findMarkets = async(
    db: Pool | PoolClient,
    status: MarketStatus | null
) => {
    const result = await db.query(
        `SELECT id, question, status, result, closes_at
        FROM market
        WHERE ($1::market_status IS NULL OR status = $1)
        ORDER BY id DESC`,
        [status]
    );
    return result.rows;
};

export const findMarketById = async (
    db: Pool | PoolClient,
    id: number
) => {
    const result = await db.query(
        `SELECT * FROM markets WHERE id = $1`,
        [id]
    );
    return result.rows[0];
};

export const findMarketForShare = async (
    db: PoolClient,
    id: number
) => {
    const result = await db.query(
        `SELECT * FROM markets WHERE id = $1 FOR SHARE`,
        [id]
    );
    return result.rows[0];
};

export const lockMarketBook = async(db: PoolClient, marketId: number) => {
    await db.query(`SELECT pg_advisory_xact_lock($1)`, [marketId]);
};