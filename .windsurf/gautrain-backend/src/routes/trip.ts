import { Router } from "express";
import { calculateTripController } from "../controllers/tripController";

export const tripRouter = Router();

tripRouter.post("/calculate", calculateTripController);

