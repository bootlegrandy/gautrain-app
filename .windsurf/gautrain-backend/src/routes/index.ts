import { Router } from "express";
import { authRouter } from "./auth";

import { cardsRouter } from "./cards";
import { tripRouter } from "./trip";
import { chatRouter } from "./chat";

export const router = Router();

router.use("/auth", authRouter);
router.use("/cards", cardsRouter);
router.use("/trip", tripRouter);
router.use("/chat", chatRouter);


