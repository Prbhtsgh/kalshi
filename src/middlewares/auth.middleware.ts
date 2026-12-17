import jwt from "jsonwebtoken";
import type { JwtPayload } from "jsonwebtoken";
import type {Request, Response, NextFunction} from "express";
import { AppError } from "../utils/AppError";

export const verifyJWT = async(req: Request, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if(!authHeader || !authHeader.startsWith("Bearer ")){
        throw new AppError(401, "Not logged in");
    }
    const token = authHeader.split(" ")[1];
    if(!token){
        throw new AppError(401, "Not logged in");
    }
    const secret = process.env.JWT_SECRET;
    if(!secret){
        console.log("JWT_SECRET is not set");
        throw new AppError(500, "Something went wrong");
    }

    try{
        const payload = jwt.verify(token, secret) as string | JwtPayload;
        if(typeof payload === "string" || typeof payload.id !== "number"){
            throw new AppError(401, "Invalid token");
        }
        res.locals.userId = payload.id;
        next();
    } catch {
        throw new AppError(401, "Invalid or expired token");
    }
};