import { Schema, Types, model } from 'mongoose';
import { USER_ROLES, USER_STATUSES, UserRole, UserStatus } from '../types/auth';

export type UserDocument = {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  status: UserStatus;
  isVerified: boolean;
  verificationTokenHash?: string;
  verificationExpiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  save: () => Promise<UserDocument>;
};

const userSchema = new Schema<UserDocument>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: USER_ROLES, required: true },
    status: { type: String, enum: USER_STATUSES, default: 'active' },
    isVerified: { type: Boolean, default: false },
    verificationTokenHash: { type: String },
    verificationExpiresAt: { type: Date },
  },
  { timestamps: true },
);

userSchema.index({ organizationId: 1, email: 1 });
userSchema.index({ verificationTokenHash: 1 });

export const User = model<UserDocument>('User', userSchema);
