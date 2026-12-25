import { HydratedDocument, Schema, Types, model } from 'mongoose';

export type ProjectFields = {
  organizationId: Types.ObjectId;
  name: string;
  description: string;
  startDate: Date;
  deadline: Date;
  memberIds: Types.ObjectId[];
  createdBy: Types.ObjectId;
  version: number;
  deleting: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type ProjectDocument = HydratedDocument<ProjectFields>;

const projectSchema = new Schema<ProjectFields>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', maxlength: 2000 },
    startDate: { type: Date, required: true },
    deadline: { type: Date, required: true },
    memberIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    version: { type: Number, default: 1 },
    deleting: { type: Boolean, default: false },
  },
  { timestamps: true },
);

projectSchema.index({ organizationId: 1, name: 1 });
projectSchema.index({ organizationId: 1, deadline: 1 });

export const Project = model<ProjectFields>('Project', projectSchema);
