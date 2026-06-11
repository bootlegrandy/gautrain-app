import type { Request, Response, NextFunction } from "express";
import { AppError } from "../types/errors";

const fareDatabase: Record<string, number> = {
  "Hatfield_Rosebank": 192,
  "Rosebank_Hatfield": 192,
  "Hatfield_Park": 204,
  "Park_Hatfield": 204,
  "Pretoria_Sandton": 180,
  "Sandton_Pretoria": 180,
  "Rosebank_Park": 64,
  "Park_Rosebank": 64,
  "Sandton_Rosebank": 64,
  "Rosebank_Sandton": 64,
  "Sandton_Rosebank_2": 64,
  "Centurion_Park": 180,
  "Park_Centurion": 180,
  "Midrand_Sandton": 112,
  "Sandton_Midrand": 112,
  "Pretoria_Park": 192,
  "Park_Pretoria": 192,
  "Hatfield_Sandton": 180,
  "Sandton_Hatfield": 180,
  "Centurion_Rosebank": 160,
  "Rosebank_Centurion": 160
};

const stations = ["Hatfield", "Pretoria", "Centurion", "Midrand", "Sandton", "Rosebank", "Park"] as const;
type Station = (typeof stations)[number];
const AIRPORT_NAME = "O.R. Tambo Airport";

function isValidStation(value: string | undefined): boolean {
  if (typeof value !== "string") return false;
  if (stations.includes(value as Station)) return true;
  return value === AIRPORT_NAME;
}

function getReturnFare(origin: string, dest: string): number {
  if (origin === dest) return 0;

  if (origin === AIRPORT_NAME || dest === AIRPORT_NAME) {
    return 220;
  }

  const key = `${origin}_${dest}`;
  if (fareDatabase[key] != null) return fareDatabase[key];

  const lowerOrigin = origin.toLowerCase();
  const lowerDest = dest.toLowerCase();
  const reverseKey = `${lowerOrigin}_${lowerDest}`;

  if (fareDatabase[reverseKey] != null) return fareDatabase[reverseKey];

  return 0;
}

export async function calculateTripController(req: Request, res: Response, next: NextFunction) {
  try {
    const { origin, destination, balance } = req.body as {
      origin?: string;
      destination?: string;
      balance?: number;
    };

    if (!isValidStation(origin) || !isValidStation(destination)) {
      throw new AppError(400, "BAD_REQUEST", "Invalid origin/destination station");
    }

    if (typeof balance !== "number" || !Number.isFinite(balance)) {
      throw new AppError(400, "BAD_REQUEST", "balance must be a finite number");
    }

    const fare = getReturnFare(origin!, destination!);
    const remainingPocketMoney = Math.trunc(balance - fare);

    return res.json({
      origin,
      destination,
      fare,
      startingBalance: balance,
      remainingPocketMoney
    });
  } catch (err) {
    next(err);
  }
}
