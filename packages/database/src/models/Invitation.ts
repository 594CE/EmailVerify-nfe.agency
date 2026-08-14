import mongoose, { Schema, Document } from "mongoose";

export interface IInvitation extends Document {
  email: string;
  teamId: mongoose.Types.ObjectId;
  token: string;
  status: "pending" | "accepted" | "rejected";
  createdAt: Date;
  updatedAt: Date;
}

const InvitationSchema: Schema = new Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    teamId: { type: Schema.Types.ObjectId, ref: "Team", required: true },
    token: { type: String, required: true, unique: true },
    status: {
      type: String,
      enum: ["pending", "accepted", "rejected"],
      default: "pending",
    },
  },
  { timestamps: true },
);

export const Invitation = mongoose.model<IInvitation>(
  "Invitation",
  InvitationSchema,
);
