import mongoose, { Schema, Document } from 'mongoose'

export interface IStudent extends Document {
  /** Optional: students sign up with mobile + OTP + password only. */
  email?: string
  password?: string
  name: string
  phone: string
  /** Name printed on certificates (English, full). Asked for at certificate time. */
  certificateName?: string
  /** Lifelong permanent roll number, e.g. CNS-2026-0001 */
  studentId?: string
  profilePic?: mongoose.Types.ObjectId | string
  status: 'active' | 'suspended'
  /** Bumped on password change/reset; older login tokens stop working. */
  sessionVersion?: number
  resetPasswordToken?: string
  resetPasswordExpiration?: Date
  createdAt?: Date
  updatedAt?: Date
}

const StudentSchema = new Schema<IStudent>(
  {
    // Unique only among students who actually have an email. The partial
    // filter keeps many email-less students from colliding on a null value.
    email: { type: String, lowercase: true, trim: true },
    password: { type: String }, // Hashed password
    name: { type: String, required: true },
    phone: { type: String, required: true },
    certificateName: { type: String, trim: true },
    studentId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      uppercase: true,
    },
    profilePic: { type: Schema.Types.ObjectId, ref: 'Media' },
    status: { type: String, enum: ['active', 'suspended'], default: 'active', required: true },
    sessionVersion: { type: Number, default: 0 },
    resetPasswordToken: { type: String },
    resetPasswordExpiration: { type: Date },
  },
  { collection: 'students', timestamps: true }
)

StudentSchema.index(
  { email: 1 },
  {
    name: 'email_unique_when_present',
    unique: true,
    partialFilterExpression: { email: { $type: 'string' } },
  },
)

// Clear cached model in dev if studentId path is missing
if (
  mongoose.models.Student &&
  (!mongoose.models.Student.schema.paths.studentId ||
    !mongoose.models.Student.schema.paths.sessionVersion ||
    !mongoose.models.Student.schema.paths.certificateName)
) {
  delete mongoose.models.Student
}

export const Student = mongoose.models.Student || mongoose.model<IStudent>('Student', StudentSchema)
