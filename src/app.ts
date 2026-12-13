import express from "express";
import type {Request, Response, NextFunction} from "express";
import { AppError } from "./utils/AppError.ts";
import authRouter from "./routes/auth.routes.ts";
import marketRouter from "./routes/markets.routes.ts";
import ordersRouter from "./routes/orders.routes.ts";
import positionRouter from "./routes/positions.routes.ts";
import walletRouter from "./routes/wallet.routes.ts";
 
export const app = express();
app.use(express.json());

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/markets", marketRouter);
app.use("/api/v1/orders", ordersRouter);
app.use("/api/v1/positions", positionRouter);
app.use("/api/v1/wallets", walletRouter);

app.use((_req: Request, res: Response) => {
    res.status(404).json({message: "Route not found"});
});

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    if(err.type === "entity.parse.failed"){
        return res.status(400).json({message: "Invalid JSON"});
    }
    if(err instanceof AppError){
        return res.status(err.status).json({message: "err.message"});
    }
    console.error(err);
    return res.status(500).json({message: "Something went wrong"});
});