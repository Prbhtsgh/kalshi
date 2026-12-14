import {Router} from "express";
import {verifyJWT} from "../middlewares/auth.middleware.ts";
import {placeOrder, cancelOrder, getOrder, listOrders} from "../services/order.service.ts";
import {parseId} from "../utils/parseId.ts";
import { releaseCents } from "../models/wallet";

const router = Router();
router.use(verifyJWT);

const STATUSES = ["open", "filled" ,"cancelled"] as const;
type OrderStatus = (typeof STATUSES) [number];

router.post("/", async(req, res) => {
    const {market_id, side, price_cents, quantity} = req.body ?? {};

    const marketId = parseId(market_id);
    if(marketId === null){
        return res.status(400).json({message: "Invalid market Id"});
    }
    if(side !== "yes" && side !== "no"){
        return res.status(400).json({message: "side must be yes or no"});
    }
    if (!Number.isInteger(price_cents) || price_cents < 1 || price_cents > 99){
        return res.status(400).json({message: "price_cents must be a whole number from 1 to 99"});
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000){
        return res.status(400).json({message: "quantity must be a whole number from 1 to 1000"});
    }
    const result = await placeOrder(res.locals.userId, marketId, side, price_cents, quantity);
    return res.status(201).json({message: "Order placed", ...result});
});

router.get("/", async(req, res) => {
    const {market_id, status} = req.query;
    let marketId: number | null = null;
    if (market_id !== undefined){
        marketId = parseId(market_id);
        if(marketId === null){
            return res.status(400).json({message: "Invalid market id"});
        }
    }
    if(status !== undefined && !STATUSES.includes(status as OrderStatus)){
        return res.status(400).json({message: "Invalid status"});
    }

    const orders = await listOrders(
        res.locals.userId,
        marketId,
        status === undefined ? null : (status as OrderStatus)
    );
    return res.status(200).json({orders});
});

router.get("/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if(id === null){
        return res.status(400).json({message: "Invalid order Id"});
    }
    const order = await getOrder(res.locals.userId, id);
    return res.status(200).json({order});
});

router.post("/:id/cancel", async(req, res) => {
    const id = parseId(req.params.id);
    if(id === null){
        return res.status(400).json({message: "Invalid order id"});
    }
    const released = await cancelOrder(res.locals.userId, id);
    return res.status(200).json({message: "Order cancelled", released_cents: released});
});

export default router;