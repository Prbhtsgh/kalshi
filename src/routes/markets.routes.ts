import {Router} from "express";
import { verifyJWT } from "../middlewares/auth.middleware.ts";
import { requireAdmin } from "../middlewares/admin.middleware.ts";
import {createMarket, listMarkets, getMarket} from "../services/market.service.ts";
import {parseId} from "../utils/parseId.ts";
import { getOrderBook } from "../services/order.service.ts";
import { findTradesByMarket } from "../models/trade.ts";
import { pool } from "../db/index.ts";
import { closeMarket, settleMarket } from "../services/settlement.service.ts";
import { AppError } from "../utils/AppError.ts";

const router = Router();
const STATUSES = ["open", "closed", "settled"] as const;
type MarketStatus = (typeof STATUSES)[number];

router.post("/", verifyJWT, requireAdmin, async (req, res) => {
    const {question, description, closes_at} = req.body ?? {};

    if(typeof question !== "string" || question.trim().length < 1 || question.trim().length > 200){
        throw new AppError(400, "question must be 1-200 characters");
    }
    if(description !== undefined && typeof description !== "string"){
        throw new AppError(400, "description must be a string");
    }
    const closesAt = new Date(closes_at);
    if(typeof closes_at !== "string" || Number.isNaN(closesAt.getTime()) || closesAt <= new Date()){
        throw new AppError(400, "closes_at must be a future date");
    }

    const market = await createMarket(
        question.trim(),
        description ?? null,
        closesAt.toISOString(),
        res.locals.userId
    );
    return res.status(201).json({message: "Market created", market});
});

router.get("/", async (req, res) => {
    const {status} = req.query;
    if(status !== undefined && !STATUSES.includes(status as MarketStatus)){
        throw new AppError(400, "Invalid status");
    }
    const markets = await listMarkets(status === undefined ? null : (status as MarketStatus));
    return res.status(200).json({markets});
});

router.get("/:id", async(req, res) => {
    const id = parseId(req.params.id);
    if(id === null){
        throw new AppError(400, "Invalid market id");
    }

    const market = await getMarket(id);
    return res.status(200).json({market});
});

router.get("/:id/orderbook", async(req, res) => {
    const id = parseId(req.params.id);
    if(id === null){
        throw new AppError(400, "Invalid market id");
    }
    const book = await getOrderBook(id);
    return res.status(200).json(book);
});

router.get("/:id/trades", async(req, res) => {
    const id = parseId(req.params.id);
    if (id === null){
        throw new AppError(400, "Invalid market id");
    }
    await getMarket(id);
    const trades = await findTradesByMarket(pool, id);
    return res.status(200).json({trades});
});

router.post("/:id/close", verifyJWT, requireAdmin, async (req, res) => {
    const id = parseId(req.params.id);
    if(id === null){
        throw new AppError(400, "Invaid market id");
    }
    const cancelled = await closeMarket(id);
    return res.status(200).json({message: "Market closed", cancelled_orders: cancelled});
});

router.post("/:id/settle", verifyJWT, requireAdmin, async(req, res) => {
    const id = parseId(req.params.id);
    if(id === null){
        throw new AppError(400, "Invalid market id");
    }
    const { result } = req.body ?? {};
    if(result !== "yes" && result !== "no"){
        throw new AppError(400, "result must be yes or no");
    }
    const settled = await settleMarket(id, result);
    return res.status(200).json({message: "Market settled", ...settled});
});

export default router;