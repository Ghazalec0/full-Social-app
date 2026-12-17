import app from '../dist/app.controller.js';
import { connectDB } from '../dist/DB/connection.js';

export default async function handler(req, res) {
  await connectDB();
  return (app.default ?? app)(req, res);
}