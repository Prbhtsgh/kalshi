import {pool, withTransaction} from "../db/index.ts";
import {addAvailable, createWalletTransaction, findWalletByUserId} from "../models/wallet.ts";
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