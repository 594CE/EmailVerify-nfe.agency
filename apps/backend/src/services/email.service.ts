import nodemailer from "nodemailer";
import { logger } from "@nfe/config";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "localhost",
  port: parseInt(process.env.SMTP_PORT || "1025"), // Mailhog or similar for dev
  secure: process.env.SMTP_SECURE === "true",
  auth: {
    user: process.env.SMTP_USER || "user",
    pass: process.env.SMTP_PASS || "pass",
  },
});

export const sendTeamInvitation = async (email: string, teamName: string, inviteLink: string) => {
  try {
    const info = await transporter.sendMail({
      from: '"NFE Platform" <no-reply@nfeplatform.com>',
      to: email,
      subject: `Invitation to join ${teamName} on NFE Platform`,
      text: `You have been invited to join ${teamName}. Please click the following link to accept the invitation: ${inviteLink}`,
      html: `<p>You have been invited to join <strong>${teamName}</strong>.</p><p>Please click the following link to accept the invitation: <a href="${inviteLink}">Join Team</a></p>`,
    });

    logger.info({ messageId: info.messageId }, "Invitation email sent");
  } catch (error) {
    logger.error({ err: error, email }, "Failed to send invitation email");
    throw error;
  }
};
