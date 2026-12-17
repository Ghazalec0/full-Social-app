import app from "../src/app.controller";
import { connectDB } from "../src/DB/connection";


connectDB().catch((err) => console.error(err));

export default app;