import { Request, Response } from "express";
import mongoose from "mongoose";
import { VerificationLog } from "@nfe/database";
import { logger } from "@nfe/config";

export const getAnalytics = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;

    const result = await VerificationLog.aggregate([
      { $match: { userId: new mongoose.Types.ObjectId(userId) } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          valid: { $sum: { $cond: [{ $eq: ["$status", "valid"] }, 1, 0] } },
          invalid: { $sum: { $cond: [{ $eq: ["$status", "invalid"] }, 1, 0] } },
          risky: { $sum: { $cond: [{ $eq: ["$status", "risky"] }, 1, 0] } },
          disposable: { $sum: { $cond: [{ $eq: ["$status", "disposable"] }, 1, 0] } },
          catchAll: { $sum: { $cond: [{ $eq: ["$status", "catch-all"] }, 1, 0] } },
        }
      }
    ]);

    let total = 0;
    let valid = 0;
    let invalid = 0;
    let risky = 0;
    let disposable = 0;
    let catchAll = 0;

    if (result && result.length > 0) {
      total = result[0].total;
      valid = result[0].valid;
      invalid = result[0].invalid;
      risky = result[0].risky;
      disposable = result[0].disposable;
      catchAll = result[0].catchAll;
    }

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
