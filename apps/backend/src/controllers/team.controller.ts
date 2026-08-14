import { Request, Response } from "express";
import crypto from "crypto";
import { Team, Invitation, User } from "@nfe/database";
import { logger } from "@nfe/config";

export const createTeam = async (req: Request, res: Response) => {
  try {
    const { name } = req.body;
    const userId = (req as any).user.userId;

    const newTeam = new Team({ name, ownerId: userId, pooledCredits: 0 });
    await newTeam.save();

    await User.findByIdAndUpdate(userId, { teamId: newTeam._id });

    res
      .status(201)
      .json({ message: "Team created successfully", team: newTeam });
  } catch (error) {
    logger.error({ err: error }, "Error creating team");
    res.status(500).json({ message: "Internal server error" });
  }
};

export const inviteMember = async (req: Request, res: Response) => {
  try {
    const { email } = req.body;
    const userId = (req as any).user.userId;

    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    const user = await User.findById(userId);
    if (!user || !user.teamId) {
      return res.status(404).json({ message: "Team not found for this user" });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser && existingUser.teamId && existingUser.teamId.toString() === user.teamId.toString()) {
      return res.status(400).json({ message: "User is already a member of this team" });
    }

    const existingInvite = await Invitation.findOne({ email, teamId: user.teamId, status: "pending" });
    if (existingInvite) {
      return res.status(400).json({ message: "Invitation already sent to this email" });
    }

    const token = crypto.randomBytes(32).toString("hex");

    const newInvitation = new Invitation({
      email,
      teamId: user.teamId,
      token,
      status: "pending",
    });

    await newInvitation.save();

    // Mock sending email
    logger.info(
      { email, teamId: user.teamId, token },
      "Invitation email sent (mock)"
    );

    res.status(200).json({ message: "Invitation sent successfully" });
  } catch (error) {
    logger.error({ err: error }, "Error inviting member");
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getTeam = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;
    const user = await User.findById(userId).populate("teamId");
    if (!user || !user.teamId) {
      return res.status(404).json({ message: "Team not found" });
    }

    // In a real app, we would query members of the team here.
    res.status(200).json({ team: user.teamId });
  } catch (error) {
    logger.error({ err: error }, "Error getting team");
    res.status(500).json({ message: "Internal server error" });
  }
};
