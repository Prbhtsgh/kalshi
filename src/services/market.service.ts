import {pool} from "../db/index.ts";
import {createMarket as insertMarket, findMarkets, findMarketById} from "../models/market.ts";
import { AppError } from "../utils/AppError.ts";

type MarketStatus = "open" | "closed" | "settled";

export const createMarket = async (
    question: string,
    description: string | null,
    closesAt: string,
    adminId: number
) => {
    return insertMarket(pool, question, description, closesAt, adminId);
};

export const listMarkets = async (status: MarketStatus | null) => {
    return findMarkets(pool, status);
};

export const getMarket = async (id: number) => {
    const market = await findMarketById(pool, id);
    if(!market){
        throw new AppError(404, "Market not found");
    }
    return market;
}