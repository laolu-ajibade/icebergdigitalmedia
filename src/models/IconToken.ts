import mongoose, { Schema, Document, Model } from "mongoose";

export interface IIconToken extends Document {
  label: string;
  iconName: string;
  order: number;
}

const IconTokenSchema: Schema = new Schema(
  {
    label: { type: String, required: true, trim: true },
    iconName: { type: String, required: true, unique: true, trim: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const IconToken: Model<IIconToken> =
  mongoose.models.IconToken ||
  mongoose.model<IIconToken>("IconToken", IconTokenSchema);
