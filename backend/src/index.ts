import app from "./app.controller";
import { connectDB } from "./DB/connection";

connectDB().catch((err) => console.error(err));

export default app;