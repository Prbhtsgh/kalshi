import type {Request, Response, NextFunction} from "express";
import {pool} from "../db/index.ts";
import { findByUserId } from "../models/user.ts";

export const requireAdmin = async (_req: Request, res: Response, next: NextFunction) => {
    const user = await findByUserId(pool, res.locals.userId);
    if(!user || !user.is_admin){
        return res.status(403).json({message: "Admins only"});
    }
    next();
};