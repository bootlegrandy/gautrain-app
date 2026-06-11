import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import dotenv from "dotenv";
import { router } from "./routes";
import { AppError } from "./types/errors";

dotenv.config();

export function createApp() {
  const app = express();

  app.use(express.json({ limit: "1mb" }));
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN ?? "*",
      credentials: true
    })
  );

  app.get("/health", (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.use("/api", router);

  // Centralized error handler
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      return res.status(err.statusCode).json({
        error: {
          message: err.message,
          code: err.code
        }
      });
    }

    // eslint-disable-next-line no-console
    console.error("[error]", err);
    return res.status(500).json({
      error: {
        message: "Internal Server Error",
        code: "INTERNAL_ERROR"
      }
    });
  });

  return app;
}

