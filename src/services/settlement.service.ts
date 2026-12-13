import { withTransaction } from "../db/index.ts";
import {lockMarketBook, findMarketForUpdate, setMarketClosed, setMarketSettled,} from "../models/market.ts";
import { findOpenOrdersByMarket, cancelOrder as markCancelled } from "../models/order.ts";
import { findPositionsByMarket } from "../models/position.ts";
import { releaseCents, addAvailable, createWalletTransaction } from "../models/wallet.ts";
import { AppError } from "../utils/AppError.ts";

export const closeMarket = async (marketId: number) => {
    return withTransaction(async(client) => {
        await lockMarketBook(client, marketId);
        const market = await findMarketForUpdate(client, marketId);
        if(!market){
            throw new AppError(404, "Market not found");
        }
        if(market.status !== "open"){
            throw new AppError(409, "Market is not open");
        }

        const orders = await findOpenOrdersByMarket(client, marketId);
        for (const order of orders) {
            const released = order.remaining_quantity * order.price_cents;
            await markCancelled(client, order.id);
            await releaseCents(client, order.user_id, released);
            await createWalletTransaction(client, order.user_id, "order_release", released, -released, {
                orderId: order.id,
                marketId,
            });
        }
        await setMarketClosed(client, marketId);
        return orders.length;
    });
};

export const settleMarket = async (marketId: number, result: "yes" | "no") => {
    return withTransaction(async(client) => {
        const market = await findMarketForUpdate(client, marketId);
        if(!market){
            throw new AppError(404, "Market not found");
        }
        if(market.status === "settled"){
            throw new AppError(409, "Market already settled");
        }
        if(market.status !== "closed"){
            throw new AppError(409, "Close the market first");
        }

        const positions = await findPositionsByMarket(client, marketId);
        let winnersPaid = 0;
        let totalPaid = 0;

        for(const position of positions){
            const winning = result === "yes" ? position.yes_quantity : position.no_quantity;
            if(winning === 0) continue;

            const payout = winning * 100;
            await addAvailable(client, position.user_id, payout);
            await createWalletTransaction(client, position.user_id, "payout", payout, 0, {marketId});

            winnersPaid += 1;
            totalPaid += payout;
        }
        await setMarketSettled(client, marketId, result);
        return {result, winners_paid: winnersPaid, total_paid_cents: totalPaid};
    });
};