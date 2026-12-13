import {Router} from "express";
import { verifyJWT } from "../middlewares/auth.middleware";
import { getWallet, deposit, listTransactions } from "../services/wallet.service";
const router = Router();

router.use(verifyJWT);

router.get("/", async(_req, res) => {
    const wallet = await getWallet(res.locals.userId);
    return res.status(200).json({wallet});
});

router.post("/deposit", async (req, res) => {
    const {amount_cents} = req.body ?? {};

    if(!Number.isInteger(amount_cents) || amount_cents < 1 || amount_cents > 100000){
        return res.status(400).json({message: "amount_cents must be a whole number from 1 to 100000",});
    }

    const wallet = await deposit(res.locals.userId, amount_cents);
    return res.status(201).json({message: "Deposit successful", wallet});
});

router.get("/transactions", async(req, res) => {
    const {limit: limitParam, cursor: cursorParam} = req.query;

    let limit = 20;
    if(limitParam !== undefined){
        limit = Number(limitParam);
        if(!Number.isInteger(limit) || limit < 1 || limit > 50){
            return res.status(400).json({message: "Invalid limit"});
        }
    }

    let cursor: number | null = null;
    if(cursorParam !== undefined){
        cursor = Number(cursorParam);
        if(!Number.isInteger(cursor) || cursor < 1){
            return res.status(400).json({message: "Invalid cursor"});
        }
    }

    const result = await listTransactions(res.locals.userId, limit, cursor);
    return res.status(200).json(result);
})

export default router;