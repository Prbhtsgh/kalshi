import {Pool} from "pg";

export const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

export const connectDB = async() => {
    try{
        await pool.query("SELECT 1");
        console.log("Connected to a database");
    }
    catch(error){
        console.log("Database connection failed", error);
        throw error;
    }
}