import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { UnAuthorizedException } from "../common";
import { ACCESS_TOKEN_SECRET } from "../config";

export function verifyAccessToken(header?: string) {
  const token = header?.split(" ")[1];
  if (!token) throw new UnAuthorizedException("token is required");
  try {
    return jwt.verify(token, ACCESS_TOKEN_SECRET) as { sub: string; email: string };
  } catch {
    throw new UnAuthorizedException("invalid or expired token");
  }
}

export const isAuthenticated = (req: Request, _res: Response, next: NextFunction): void => {
  req.user = verifyAccessToken(req.headers.authorization);
  next();
};

export const isAuthGQL = (context: any): string => {
  context.payload = verifyAccessToken(context.headers.authorization);
  return context.payload.sub;
};
