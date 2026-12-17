import express from "express";
import app from "./app.controller";
import { connectDB } from "./DB/connection";


void express;

connectDB().catch((err) => console.error(err));

export default app;