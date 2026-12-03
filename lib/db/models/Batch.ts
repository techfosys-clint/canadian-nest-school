import mongoose, { Schema, Document } from 'mongoose'

export interface IBatch extends Document {
  name: string
  course: mongoose.Types.ObjectId | string
  /** Main instructor (always the first of `instructors`). */
  instructor: mongoose.Types.ObjectId | string
  /**
   * Everyone teaching this batch, main instructor first. Older batches may
   * only have `instructor`; use `batchInstructorIds()` to read both.
   */
  instructors?: (mongoose.Types.ObjectId | string)[]
  firstClassAt?: Date
  classSchedule?: string
  orientationDate?: Date
  startDate: Date
  endDate: Date
  /**
   * Enrollment join window (separate from class start/end).
   * Students may only join while now is within [joinOpensAt, joinClosesAt].
   */
  joinOpensAt?: Date | null
  joinClosesAt?: Date | null
  status: 'upcoming' | 'active' | 'completed'
  students: mongoose.Types.ObjectId[] | string[]
  // Maximum number of students who can join this batch. 0 = unlimited.
  // Once students.length reaches maxStudents, the batch stops accepting
  // new joins.
  maxStudents: number
  createdAt: Date
  updatedAt: Date
}

const BatchSchema = new Schema<IBatch>(
  {
    name: { type: String, required: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    instructor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    instructors: { type: [{ type: Schema.Types.ObjectId, ref: 'User' }], default: undefined },
    firstClassAt: Date,
    classSchedule: { type: String, trim: true },
    orientationDate: Date,
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    joinOpensAt: { type: Date, default: null },
    joinClosesAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ['upcoming', 'active', 'completed'],
      default: 'upcoming',
      required: true,
    },
    students: [{ type: Schema.Types.ObjectId, ref: 'Student' }],
    maxStudents: { type: Number, default: 0, min: 0 },
  },
  { collection: 'batches', timestamps: true }
)

// Open batches are listed per course at checkout and in the admin panel.
BatchSchema.index({ course: 1 })
// An instructor's own batches (admin panel, attendance).
BatchSchema.index({ instructors: 1 })

if (
  mongoose.models.Batch &&
  (!mongoose.models.Batch.schema.paths.firstClassAt ||
    !mongoose.models.Batch.schema.paths.instructors)
) {
  delete mongoose.models.Batch
}

export const Batch =
  mongoose.models.Batch || mongoose.model<IBatch>('Batch', BatchSchema)
