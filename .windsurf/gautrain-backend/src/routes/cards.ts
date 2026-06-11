import { Router } from "express";
import { getCardsController, upsertCardController, transferBetweenCardsController } from "../controllers/cardsController";

export const cardsRouter = Router();

cardsRouter.get("/", getCardsController);
cardsRouter.post("/", upsertCardController);
cardsRouter.post("/transfer", transferBetweenCardsController);

