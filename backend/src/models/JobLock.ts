import { Schema, model } from 'mongoose';

export type JobLockFields = {
  key: string;
  owner: string;
  lockedUntil: Date;
};

const jobLockSchema = new Schema<JobLockFields>(
  {
    key: { type: String, required: true, unique: true },
    owner: { type: String, required: true },
    lockedUntil: { type: Date, required: true },
  },
  { timestamps: true },
);

export const JobLock = model<JobLockFields>('JobLock', jobLockSchema);
