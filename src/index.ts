import {app} from "./app.ts";
import {connectDB} from "./db/index.ts";

const port = Number(process.env.PORT);
connectDB()
.then(() => {
    app.listen(port, () => {
        console.log(`Server running on port ${port}`);
    })
})
.catch((err) => {
    console.log("Database connection failed", err);
    process.exit(1);
});