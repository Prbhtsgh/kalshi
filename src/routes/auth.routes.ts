import {Router} from "express";
import {verifyJWT} from "../middlewares/auth.middleware.ts";
import {signup, login} from "../services/auth.service.ts";
import { findByUserId } from "../models/user.ts";
import {pool} from "../db/index.ts";
import { AppError } from "../utils/AppError.ts";

const router = Router();

router.post("/signup", async (req, res) => {
    const {username, email, password} = req.body ?? {};

    if(typeof username !== "string" || typeof email !== "string" || typeof password !== "string" || !username || !email || !password){
        throw new AppError(400, "All fields are required");
    }
    if(username.length > 15){
        throw new AppError(400, "Username can be at most 15 characters");
    }
    if(email.length > 254){
        throw new AppError(400, "Email can be at most 254 characters");
    }
    if(password.length < 8){
        throw new AppError(400, "Password must be at least 8 characters");
    }

    const user = await signup(username, email, password);
    return res.status(201).json({message: "User created", user});
});

router.post("/login", async (req, res) => {
    const {username, password} = req.body ?? {};
    if(typeof username !== "string" || typeof password !== "string" || !username || !password){
        throw new AppError(400, "Username and password are required");
    }

    const token = await login(username, password);
    return res.status(200).json({message: "Login successful", token});
});

router.get("/me", verifyJWT, async (_req, res) => {
    const user = await findByUserId(pool, res.locals.userId);
    if(!user){
        throw new AppError(404, "User not found");
    }
    return res.status(200).json({user});
});

export default router;