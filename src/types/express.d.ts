import { AuthUser } from "../middlewares/verifyJWT";

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export {};
