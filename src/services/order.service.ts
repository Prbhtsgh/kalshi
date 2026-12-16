import type { PoolClient } from "pg";
import {pool, withTransaction} from "../db/index.ts";
import { findMarketForShare, lockMarketBook } from "../models/market";
import {createOrder, lockOrderById, cancelOrder as markCancelled,
    findOrderById, findOrdersByUser, getOrderBook as findOrderBook,
    findMatchingOrders,
    fillOrder
} from "../models/order.ts";
import { createTrade } from "../models/trade.ts";
import { addPosition } from "../models/position.ts";
import { computeFills } from "./matching.service.ts";
import { holdCents, releaseCents, createWalletTransaction, spendHeld } from "../models/wallet.ts";
import { getMarket } from "./market.service.ts";
import { AppError } from "../utils/AppError.ts";

type Side = "yes" | "no";
type OrderStatus = "open" | "filled" | "cancelled";

export const releaseOrder = async(
    client: PoolClient,
    order: { id: number, user_id: number, price_cents: number, remaining_quantity: number},
    marketId: number
) => {
    const released = order.remaining_quantity * order.price_cents;
    await markCancelled(client, order.id);
    await releaseCents(client, order.user_id, released);
    await createWalletTransaction(client, order.user_id, "order_release", released, -released, {
        orderId: order.id,
        marketId,
    });
    return released;
};

export const placeOrder = async (
    userId: number,
    marketId: number,
    side: Side,
    priceCents: number,
    quantity: number
) => {
    return withTransaction(async (client) => {
        await lockMarketBook(client, marketId);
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
            if (err.code === "23514"){
                throw new AppError(409, "Not enough money");
            }
            throw err;
        }
        if(!wallet){
            throw new AppError(404, "Wallet not found");
        }

        const order = await createOrder(client, userId, marketId, side, priceCents, quantity);
        await createWalletTransaction(client, userId, "order_hold", -cost, cost,{
            orderId: order.id,
            marketId,
        });

        const otherSide = side === "yes" ? "no" : "yes";
        const resting = await findMatchingOrders(client, marketId, otherSide, 100 - priceCents);
        const { fills, selfCrossed } = computeFills(userId, priceCents, quantity, resting);

        for(const own of selfCrossed){
            await releaseOrder(client, own, marketId);
        }

        const trades = [];
        for(const fill of fills){
            const yesOrderId = side === "yes" ? order.id : fill.resting.id;
            const noOrderId = side === "yes" ? fill.resting.id : order.id;
            const yesPrice = side === "yes" ? fill.incomingPrice : fill.restingPrice;

            const trade = await createTrade(client, marketId, yesOrderId, noOrderId, yesPrice, fill.quantity);
            await fillOrder(client, fill.resting.id, fill.quantity);
            await fillOrder(client, order.id, fill.quantity);

            const restingSpent = fill.restingPrice * fill.quantity;
            await spendHeld(client, fill.resting.user_id, restingSpent, 0);
            await createWalletTransaction(client, fill.resting.user_id, "trade", 0, -restingSpent, {
                orderId: fill.resting.id,
                tradeId: trade.id,
                marketId,
            });

            const incomingHeld = priceCents * fill.quantity;
            const refund = (priceCents - fill.incomingPrice) * fill.quantity;
            await spendHeld (client, userId, incomingHeld, refund);
            await createWalletTransaction(client, userId, "trade", refund, -incomingHeld, {
                orderId: order.id,
                tradeId: trade.id,
                marketId,
            });
            
            await addPosition(client, fill.resting.user_id, marketId, otherSide, fill.quantity);
            await addPosition(client, userId, marketId, side, fill.quantity);

            trades.push({id: trade.id, price_cents: fill.incomingPrice, quantity: fill.quantity});
        }
        const updated = await findOrderById(client, order.id);
        return {order: updated, trades, self_trade_cancelled: selfCrossed.map((o) => o.id)};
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

        return releaseOrder(client, order, order.market_id);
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