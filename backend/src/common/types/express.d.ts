declare module "express-serve-static-core" {
  export interface Request {
    user: { sub: string; email: string };
  }
}

export {};
