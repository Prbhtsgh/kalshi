import {Router} from "express";
import { verifyJWT } from "../middlewares/auth.middleware.ts";
import {pool} from "../db/index.ts";
import { findPositionsByUser } from "../models/position.ts";

const router = Router();

router.get("/", verifyJWT, async(_req, res) => {
    const positions = await findPositionsByUser(pool, res.locals.userId);
    return res.status(200).json({positions});
});

export default router;