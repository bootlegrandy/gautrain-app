import type { Request, Response, NextFunction } from "express";
import { prisma } from "../config/prisma";
import { AppError } from "../types/errors";

function getUserId(req: Request): string {
  // In a production system you'd use a proper auth middleware.
  // For now we expect the client to pass userId explicitly.
  const bodyUserId = (req.body as { userId?: string } | undefined)?.userId;
  const queryUserId = (req.query as { userId?: string } | undefined)?.userId;
  const headerUserId = req.header("x-user-id");

  const userId = headerUserId ?? bodyUserId ?? queryUserId;
  if (!userId) throw new AppError(401, "UNAUTHORIZED", "Missing user context (userId)");
  return userId;
}

export async function getCardsController(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = getUserId(req);

    const cards = await prisma.transitCard.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" }
    });

    return res.json({ cards });
  } catch (err) {
    next(err);
  }
}

export async function upsertCardController(req: Request, res: Response, next: NextFunction) {
  try {
    const { balance, serialNumber, isActive, cardType } = req.body as {
      userId?: string;
      balance?: number;
      serialNumber?: string;
      isActive?: boolean;
      cardType?: string;
    };

    const userId = getUserId(req);

    if (typeof balance !== "number" || !Number.isFinite(balance)) {
      throw new AppError(400, "BAD_REQUEST", "balance must be a number");
    }
    if (!serialNumber) {
      throw new AppError(400, "BAD_REQUEST", "serialNumber is required");
    }

    const normalizedCardType =
      typeof cardType === "string" &&
      (cardType === "BANK" || cardType === "GAUTRAIN")
        ? cardType
        : "BANK";

    const card = await prisma.transitCard.upsert({
      where: { serialNumber },
      update: {
        userId,
        balance: Math.max(0, Math.trunc(balance)),
        isActive: typeof isActive === "boolean" ? isActive : true,
        cardType: normalizedCardType
      },
      create: {
        userId,
        balance: Math.max(0, Math.trunc(balance)),
        serialNumber,
        isActive: typeof isActive === "boolean" ? isActive : true,
        cardType: normalizedCardType
      }
    });

    return res.json({ card });
  } catch (err) {
    next(err);
  }
}

type TransferInput = {
  userId?: string;
  fromSerialNumber?: string;
  toSerialNumber?: string;
  amount?: number;
};

export async function transferBetweenCardsController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { fromSerialNumber, toSerialNumber, amount } = req.body as TransferInput;
    const userId = getUserId(req);

    if (!fromSerialNumber || !toSerialNumber) {
      throw new AppError(400, "BAD_REQUEST", "fromSerialNumber and toSerialNumber are required");
    }
    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
      throw new AppError(400, "BAD_REQUEST", "amount must be a positive number");
    }
    if (fromSerialNumber === toSerialNumber) {
      throw new AppError(400, "BAD_REQUEST", "Cannot transfer to the same card");
    }

    const truncAmount = Math.trunc(amount);

    const cards = await prisma.transitCard.findMany({
      where: {
        userId,
        serialNumber: { in: [fromSerialNumber, toSerialNumber] }
      }
    });

    if (cards.length !== 2) {
      throw new AppError(404, "NOT_FOUND", "One or both cards not found for this user");
    }

    const fromCard = cards.find((c) => c.serialNumber === fromSerialNumber)!;
    const toCard = cards.find((c) => c.serialNumber === toSerialNumber)!;

    if (fromCard.balance < truncAmount) {
      throw new AppError(400, "BAD_REQUEST", "Insufficient balance on source card");
    }

    const [updatedFrom, updatedTo] = await prisma.$transaction([
      prisma.transitCard.update({
        where: { serialNumber: fromSerialNumber },
        data: {
          balance: {
            decrement: truncAmount
          }
        }
      }),
      prisma.transitCard.update({
        where: { serialNumber: toSerialNumber },
        data: {
          balance: {
            increment: truncAmount
          }
        }
      })
    ]);

    return res.json({
      fromCard: updatedFrom,
      toCard: updatedTo,
      transferredAmount: truncAmount
    });
  } catch (err) {
    next(err);
  }
}

