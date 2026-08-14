import { Request, Response } from "express";
import { Team, Invitation } from "@nfe/database";
import { User } from "@nfe/database";
import { logger } from "@nfe/config";
import crypto from "crypto";
import { sendTeamInvitation } from "../services/email.service";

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

    const user = await User.findById(userId).populate("teamId");
    if (!user || !user.teamId) {
      return res.status(404).json({ message: "Team not found" });
    }

    const team = user.teamId as any;

    if (team.ownerId.toString() !== userId) {
      return res.status(403).json({ message: "Only team owners can invite members" });
    }

    const existingInvitation = await Invitation.findOne({ email, teamId: team._id, status: "pending" });
    if (existingInvitation) {
      return res.status(400).json({ message: "Invitation already sent" });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser && existingUser.teamId && existingUser.teamId.toString() === team._id.toString()) {
      return res.status(400).json({ message: "User is already in the team" });
    }

    const token = crypto.randomBytes(32).toString("hex");

    const newInvitation = new Invitation({
      email,
      teamId: team._id,
      token
    });
    await newInvitation.save();

    const inviteLink = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/invite?token=${token}`;
    await sendTeamInvitation(email, team.name, inviteLink);

    res.status(200).json({ message: "Invitation sent" });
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

export const acceptInvitation = async (req: Request, res: Response) => {
  try {
    const { token } = req.body;
    const userId = (req as any).user.userId;

    const invitation = await Invitation.findOne({ token, status: "pending" });
    if (!invitation) {
      return res.status(404).json({ message: "Invalid or expired invitation" });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (user.email !== invitation.email) {
      return res.status(403).json({ message: "This invitation is not for your email address" });
    }

    invitation.status = "accepted";
    await invitation.save();

    user.teamId = invitation.teamId;
    await user.save();

    res.status(200).json({ message: "Invitation accepted successfully" });
  } catch (error) {
    logger.error({ err: error }, "Error accepting invitation");
    res.status(500).json({ message: "Internal server error" });
  }
};
