import {pool, withTransaction} from "../db/index.ts";
import { findMarketForShare } from "../models/market";
import {createOrder, lockOrderById, cancelOrder as markCancelled,
    findOrderById, findOrdersByUser, getOrderBook as findOrderBook
} from "../models/order.ts";
import { holdCents, releaseCents, createWalletTransaction } from "../models/wallet.ts";
import { getMarket } from "./market.service.ts";
import { AppError } from "../utils/AppError.ts";

type Side = "yes" | "no";
type OrderStatus = "open" | "filled" | "cancelled";

export const placeOrder = async (
    userId: number,
    marketId: number,
    side: Side,
    priceCents: number,
    quantity: number
) => {
    return  withTransaction(async(client) => {
        const market = await findMarketForShare(client, marketId);
        if(!market){
            throw new AppError(404, "Market not found");
        }
        if(market.status !== "open" || new Date(market.closes_at) <= new Date()){
            throw new AppError(409, "Market is not open");
        }

        const cost = priceCents * quantity;
        let wallet;
        try {
            wallet = await holdCents(client, userId, cost);
        } catch (err: any){
            if(err.code === "23514"){
                throw new AppError(409, "Not enough money");
            }
            throw err;
        }
        if(!wallet){
            throw new AppError(404, "Wallet not found");
        }

        const order = await createOrder(client, userId, marketId, side, priceCents, quantity);
        await createWalletTransaction(client, userId, "order_hold", -cost, cost, {
            orderId: order.id,
            marketId,
        });

        return { order, trades: [] };
    });
};

export const cancelOrder = async (userId: number, orderId: number) => {
    return withTransaction(async(client) => {
        const order = await lockOrderById(client, orderId);
        if(!order || order.user_id !== userId){
            throw new AppError(404, "Order not found");
        }
        if(order.status !== "open"){
            throw new AppError(409, "Order is not open");
        }

        const released = order.remaining_quantity * order.price_cents;
        await markCancelled(client, orderId);
        await releaseCents(client, userId, released);
        await createWalletTransaction(client, userId, "order_release", released, -released, {
            orderId, marketId: order.market_id,
        });
        return released;
    });
};

export const getOrder = async(userId: number, orderId: number) => {
    const order = await findOrderById(pool, orderId);
    if(!order || order.user_id !== userId){
        throw new AppError(404, "Order not found");
    }
    return order;
};

export const listOrders = async (
    userId: number,
    marketId: number | null,
    status: OrderStatus | null
) => {
    return findOrdersByUser(pool, userId, marketId, status);
};

export const getOrderBook = async (marketId: number) => {
    await getMarket(marketId);
    const rows = await findOrderBook(pool, marketId);
    return {
        yes: rows.filter((r) => r.side === "yes").map(({price_cents, quantity}) => ({price_cents, quantity})),
        no: rows.filter((r) => r.side === "no").map(({price_cents, quantity}) => ({price_cents, quantity})),
    };
};