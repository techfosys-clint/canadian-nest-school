import mongoose, { Schema, Document } from 'mongoose'

export interface IUser extends Document {
  email: string
  password?: string
  name: string
  phone?: string
  profilePic?: mongoose.Types.ObjectId | string
  role: 'admin' | 'staff' | 'instructor'
  designation?: string
  /** Public rich-text intro shown on course pages (optional). */
  bio?: string
  /** Bangla bio — used when locale is `bn` if set. */
  bioBn?: string
  /**
   * When true, this staff/admin/instructor appears on the public Instructors page
   * (founders, MDs, chief instructors who may use the admin role).
   */
  showOnInstructorsPage?: boolean
  resetPasswordToken?: string
  resetPasswordExpiration?: Date
  permissions?: string[]
  isSuperAdmin?: boolean
  status: 'active' | 'suspended'
  /** Bumped on password change/reset; older login tokens stop working. */
  sessionVersion?: number
}

const UserSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String }, // Hashed password
    name: { type: String, required: true },
    phone: { type: String },
    profilePic: { type: Schema.Types.ObjectId, ref: 'Media' },
    role: { type: String, enum: ['admin', 'staff', 'instructor'], default: 'staff', required: true },
    designation: { type: String },
    bio: { type: String, default: '' },
    bioBn: { type: String, default: '' },
    showOnInstructorsPage: { type: Boolean, default: false },
    resetPasswordToken: { type: String },
    resetPasswordExpiration: { type: Date },
    permissions: { type: [String], default: [] },
    // The root account created via the first-time setup wizard. No one —
    // not even another admin — may delete a super admin account, protecting
    // the root account from being removed by a compromised or rogue admin.
    isSuperAdmin: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'suspended'], default: 'active', required: true },
    sessionVersion: { type: Number, default: 0 },
  },
  { collection: 'users', timestamps: true }
)

if (
  mongoose.models.User &&
  (!mongoose.models.User.schema.paths.bio ||
    !mongoose.models.User.schema.paths.bioBn ||
    !mongoose.models.User.schema.paths.showOnInstructorsPage ||
    !mongoose.models.User.schema.paths.sessionVersion)
) {
  delete mongoose.models.User
}

export const User = mongoose.models.User || mongoose.model<IUser>('User', UserSchema)
