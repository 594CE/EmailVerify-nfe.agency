import { Request, Response } from "express";
import { VerificationLog } from "@nfe/database";
import { logger } from "@nfe/config";
import mongoose from "mongoose";

export const getAnalytics = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;
    const objectIdUserId = new mongoose.Types.ObjectId(userId);

    const aggResult = await VerificationLog.aggregate([
      { $match: { userId: objectIdUserId } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          valid: { $sum: { $cond: [{ $eq: ["$status", "valid"] }, 1, 0] } },
          invalid: { $sum: { $cond: [{ $eq: ["$status", "invalid"] }, 1, 0] } },
          risky: { $sum: { $cond: [{ $eq: ["$status", "risky"] }, 1, 0] } },
          disposable: { $sum: { $cond: [{ $eq: ["$status", "disposable"] }, 1, 0] } },
          catchAll: { $sum: { $cond: [{ $eq: ["$status", "catch-all"] }, 1, 0] } },
        },
      },
    ]);

    const metrics = aggResult[0] || {
      total: 0,
      valid: 0,
      invalid: 0,
      risky: 0,
      disposable: 0,
      catchAll: 0,
    };

    const { total, valid, invalid, risky, disposable, catchAll } = metrics;

    const successRate = total ? (valid / total) * 100 : 0;
    const bounceRisk = total ? ((invalid + risky) / total) * 100 : 0;

    res.json({
      total,
      valid,
      invalid,
      risky,
      disposable,
      catchAll,
      successRate: successRate.toFixed(1),
      bounceRisk: bounceRisk.toFixed(1),
    });
  } catch (error) {
    logger.error({ err: error }, "Error fetching analytics");
    res.status(500).json({ message: "Internal Server Error" });
  }
};
