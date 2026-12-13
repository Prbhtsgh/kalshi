import {pool, withTransaction} from "../db/index.ts";
import {addAvailable, createWalletTransaction, findTransactionsByUserId, findWalletByUserId} from "../models/wallet.ts";
import { AppError } from "../utils/AppError";

export const getWallet = async(userId: number) => {
    const wallet = await findWalletByUserId(pool, userId);
    if(!wallet){
        throw new AppError(404, "Wallet not found");
    }
    return wallet;
};

export const deposit = async (userId: number, amountCents: number) => {
    return withTransaction(async(client) => {
        const wallet = await addAvailable(client, userId, amountCents);
        if(!wallet){
            throw new AppError(404, "Wallet not found");
        }
        await createWalletTransaction(client, userId, "deposit", amountCents, 0);
        return wallet;
    });
};

export const listTransactions = async(userId: number, limit: number, cursor: number | null) => {
    const rows = await findTransactionsByUserId(pool, userId, limit, cursor);
    const hasMore = rows.length > limit;
    const transactions = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? transactions[transactions.length - 1].id : null;
    return {transactions, next_cursor: nextCursor};
};