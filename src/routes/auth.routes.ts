import {Router} from "express";
import {verifyJWT} from "../middlewares/auth.middleware.ts";
import {signup, login} from "../services/auth.service.ts";
import { findByUserId } from "../models/user.ts";
import {pool} from "../db/index.ts";

const router = Router();

router.post("/signup", async (req, res) => {
    const {username, email, password} = req.body ?? {};

    if(typeof username !== "string" || typeof email !== "string" || typeof password !== "string" || !username || !email || !password){
        return res.status(400).json({message: "All fields are required"});
    }
    if(username.length > 15){
        return res.status(400).json({message: "Username can be at most 15 characters"});
    }
    if(email.length > 254){
        return res.status(400).json({message: "Email can be at most 254 characters"});
    }
    if(password.length < 8){
        return res.status(400).json({message: "Passwor must be at least 8 characters"});
    }

    const user = await signup(username, email, password);
    return res.status(201).json({message: "User created", user});
});

export default router;