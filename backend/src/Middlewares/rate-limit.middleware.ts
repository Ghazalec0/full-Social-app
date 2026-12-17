import { Request, Response, NextFunction } from "express";

export function rateLimit(max: number, windowMs: number) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip}:${req.path}`;
    const now = Date.now();
    let entry = hits.get(key);
    if (!entry || entry.resetAt < now) hits.set(key, (entry = { count: 0, resetAt: now + windowMs }));
    if (++entry.count > max) return res.status(429).json({ success: false, message: "too many attempts, try again later" });
    next();
  };
}
