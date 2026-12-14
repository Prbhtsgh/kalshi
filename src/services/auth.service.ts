import jwt from "jsonwebtoken";
import {pool, withTransaction} from "../db/index.ts";
import {createUser, findByUsername} from "../models/user.ts";
import {createWallet} from "../models/wallet.ts";
import { AppError } from "../utils/AppError.ts";

export const signup = async (username: string, email: string, password: string) => {
    const passwordHash = await Bun.password.hash(password);

    try{
        return await withTransaction(async(client) => {
            const user = await createUser(client, username, email, passwordHash);
            await createWallet(client, user.id);
            return user;
        });
    } catch(err: any){
        if(err.code === "23505"){
            if(err.constraint === "users_username_key"){
                throw new AppError(409, "Username already taken");
            }
            if(err.constraint === "users_email_key"){
                throw new AppError(409, "Email already taken");
            }
        }
        throw err;
    }
};

export const login = async (username: string, password: string) => {
    const user = await findByUsername(pool, username);
    if(!user){
        throw new AppError(401, "Invalid username or password");
    }
    const valid = await Bun.password.verify(password, user.password_hash);
    if(!valid){
        throw new AppError(401, "Invalid username or password");
    }
    const secret = process.env.JWT_SECRET;
    if(!secret){
        throw new Error("JWT_SECRET is not set");
    }

    return jwt.sign({id: user.id}, secret, {expiresIn: "1d"});
};