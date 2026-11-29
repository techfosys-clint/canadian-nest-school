import mongoose, { Schema, Document } from 'mongoose'

/** The last page a student was on in each eBook (for "Continue reading"). */
export interface IEbookProgress extends Document {
  student: mongoose.Types.ObjectId | string
  product: mongoose.Types.ObjectId | string
  page: number
  totalPages: number
  updatedAt: Date
}

const EbookProgressSchema = new Schema<IEbookProgress>(
  {
    student: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    page: { type: Number, required: true, min: 1 },
    totalPages: { type: Number, required: true, min: 1 },
  },
  { collection: 'ebook_progress', timestamps: true },
)

EbookProgressSchema.index({ student: 1, product: 1 }, { unique: true })

export const EbookProgress: mongoose.Model<IEbookProgress> =
  (mongoose.models.EbookProgress as mongoose.Model<IEbookProgress> | undefined) ||
  mongoose.model<IEbookProgress>('EbookProgress', EbookProgressSchema)
