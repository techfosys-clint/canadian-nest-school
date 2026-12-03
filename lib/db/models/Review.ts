import mongoose, { Schema, Document } from 'mongoose'

export interface IReview extends Document {
  course: mongoose.Types.ObjectId | string
  student: mongoose.Types.ObjectId | string
  rating: '1' | '2' | '3' | '4' | '5'
  comment: string
  status: 'pending' | 'approved' | 'rejected'
  /**
   * Written by an admin/staff member in the panel (not by the student).
   * Such reviews stand on their own: they don't wait for teacher reviews.
   */
  addedByAdmin?: boolean
}

const ReviewSchema = new Schema<IReview>(
  {
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    student: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
    rating: { type: String, enum: ['1', '2', '3', '4', '5'], default: '5', required: true },
    comment: { type: String, required: true },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', required: true },
    addedByAdmin: { type: Boolean, default: false },
  },
  { collection: 'reviews', timestamps: true }
)

// Course pages and the student's own reviews.
ReviewSchema.index({ course: 1 })
ReviewSchema.index({ student: 1 })

if (mongoose.models.Review && !mongoose.models.Review.schema.paths.addedByAdmin) {
  delete mongoose.models.Review
}

export const Review = mongoose.models.Review || mongoose.model<IReview>('Review', ReviewSchema)
