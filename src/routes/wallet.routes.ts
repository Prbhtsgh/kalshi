import {Router} from "express";
import { verifyJWT } from "../middlewares/auth.middleware";
import { getWallet, deposit } from "../services/wallet.service";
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

export default router;