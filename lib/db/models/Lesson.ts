import mongoose, { Schema, Document } from 'mongoose'

export interface IQuizQuestion {
  questionText: string
  options: string[]
  correctAnswerIndex: number
  image?: mongoose.Types.ObjectId | string
  imageUrl?: string
}

export interface ILesson extends Document {
  title: string
  slug: string
  course: mongoose.Types.ObjectId | string
  /**
   * Optional batch scope. When set, only students enrolled in this batch
   * see the lesson/recording. Leave empty for all batches.
   */
  batch?: mongoose.Types.ObjectId | string
  batchSettings?: ILessonBatchSettings[]
  hasDefaultDelivery?: boolean
  order: number
  moduleOrder?: number
  moduleName?: string
  lessonType: 'recorded' | 'live' | 'quiz' | 'assignment'
  totalMarks?: number
  videoUrl?: string
  videoFile?: mongoose.Types.ObjectId | string
  livePlatform?: 'zoom' | 'meet' | 'teams' | 'other'
  autoGenerateZoom: boolean
  liveUrl?: string
  liveDate?: Date
  content?: any // Lexical rich text
  duration: number
  isPreviewable: boolean
  reminderSent?: boolean
  quizQuestions?: IQuizQuestion[]
  seo?: {
    metaTitle?: string
    metaDescription?: string
    keywords?: string
  }
}

export interface ILessonBatchSettings {
  batch: mongoose.Types.ObjectId | string
  lessonType: ILesson['lessonType']
  videoUrl?: string
  livePlatform?: ILesson['livePlatform']
  liveUrl?: string
  liveDate?: Date
  autoGenerateZoom?: boolean
  reminderSent?: boolean
  duration: number
  order: number
}

const BatchSettingsSchema = new Schema<ILessonBatchSettings>({
  batch: { type: Schema.Types.ObjectId, ref: 'Batch', required: true },
  lessonType: { type: String, enum: ['recorded', 'live', 'quiz', 'assignment'], required: true },
  videoUrl: String,
  livePlatform: { type: String, enum: ['zoom', 'meet', 'teams', 'other'] },
  liveUrl: String,
  liveDate: Date,
  autoGenerateZoom: Boolean,
  reminderSent: Boolean,
  duration: { type: Number, required: true, min: 1 },
  order: { type: Number, required: true, min: 1 },
}, { _id: false })

const QuizQuestionSchema = new Schema<IQuizQuestion>({
  questionText: { type: String, required: true },
  options: [{ type: String, required: true }],
  correctAnswerIndex: { type: Number, required: true },
  image: { type: Schema.Types.ObjectId, ref: 'Media' },
  imageUrl: String
}, { _id: false })

const LessonSchema = new Schema<ILesson>(
  {
    title: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    batch: { type: Schema.Types.ObjectId, ref: 'Batch', default: null },
    batchSettings: { type: [BatchSettingsSchema], default: undefined },
    hasDefaultDelivery: Boolean,
    // Course-wide serial number — assigned automatically on the server,
    // never editable from the admin form.
    order: { type: Number, required: true, min: 1 },
    // Position of the lesson inside its module (1st lesson of a module = 1)
    moduleOrder: { type: Number, min: 1 },
    moduleName: { type: String, default: 'General Module' },
    lessonType: { type: String, enum: ['recorded', 'live', 'quiz', 'assignment'], default: 'recorded', required: true },
    totalMarks: { type: Number, default: 100 },
    videoUrl: String,
    videoFile: { type: Schema.Types.ObjectId, ref: 'Video' },
    livePlatform: { type: String, enum: ['zoom', 'meet', 'teams', 'other'], default: 'zoom' },
    autoGenerateZoom: { type: Boolean, default: false },
    liveUrl: String,
    liveDate: Date,
    content: Schema.Types.Mixed, // Lexical RichText
    duration: { type: Number, required: true },
    isPreviewable: { type: Boolean, default: false },
    reminderSent: { type: Boolean, default: false },
    quizQuestions: [QuizQuestionSchema],
    seo: {
      metaTitle: String,
      metaDescription: String,
      keywords: String,
    },
  },
  { collection: 'lessons', timestamps: true }
)

// Clear old model cache in development if newly added fields are not registered in compiled schema paths
// Lessons are almost always loaded per course.
LessonSchema.index({ course: 1 })

if (
  mongoose.models.Lesson &&
  (!mongoose.models.Lesson.schema.paths.moduleName ||
    !mongoose.models.Lesson.schema.paths.moduleOrder ||
    !mongoose.models.Lesson.schema.paths.batchSettings)
) {
  delete mongoose.models.Lesson
}

export const Lesson = mongoose.models.Lesson || mongoose.model<ILesson>('Lesson', LessonSchema)
