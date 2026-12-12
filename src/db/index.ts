import {Pool, type PoolClient} from "pg";

if(!process.env.DATABASE_URL){
    throw new Error("DATABASE_URL is not set");
}
export const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

export const connectDB = async() => {
    try{
        await pool.query("SELECT 1");
        console.log("Connected to a database");
    }
    catch(error){
        console.error("Database connection failed", error);
        throw error;
    }
};

export const withTransaction = async <T>(
    fn: (client: PoolClient) => Promise<T>
): Promise<T> => {
    const client = await pool.connect();
    try{
        await client.query("BEGIN");
        const result = await fn(client);
        await client.query("COMMIT");
        return result;
    } catch (error){
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};