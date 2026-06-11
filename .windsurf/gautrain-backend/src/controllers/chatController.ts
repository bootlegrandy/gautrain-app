import type { Request, Response, NextFunction } from "express";
import { generateVibeSuggestion } from "../services/aiService";
import { AppError } from "../types/errors";

export async function chatController(req: Request, res: Response, next: NextFunction) {
  try {
    const body = req.body as {
      message?: string;
      chatHistory?: any[];
      context?: {
        cardBalance?: number;
        origin?: string;
        destination?: string;
        leftoverPocketBudget?: number;
        chosenRoute?: string;
        touristMode?: boolean;
        airportOrigin?: boolean;
        destinationStation?: string;
      };
    };

    if (!body.message) {
      throw new AppError(400, "BAD_REQUEST", "message is required");
    }

    const chatHistory = Array.isArray(body.chatHistory) ? body.chatHistory : [];
    const context = body.context ?? {};

    const userContext = {
      cardBalance: context.cardBalance ?? 0,
      origin: context.origin ?? "",
      destination: context.destination ?? "",
      leftoverPocketBudget: context.leftoverPocketBudget ?? 0,
      chosenRoute: context.chosenRoute ?? "",
      touristMode: Boolean(context.touristMode),
      airportOrigin: Boolean(context.airportOrigin),
      destinationStation: context.destinationStation ?? context.destination ?? ""
    };

    const reply = await generateVibeSuggestion(userContext, body.message, chatHistory);

    return res.json({ reply });
  } catch (err) {
    next(err);
  }
}

