import React from 'react'
import { notFound } from 'next/navigation'
import { connectToDatabase } from '@/lib/db/mongodb'
import { Course } from '@/lib/db/models/Course'
import { Lesson } from '@/lib/db/models/Lesson'
import { localizeCourseDoc } from '@/lib/i18n/localizeCourse'
import '@/lib/db/models/Category'
import '@/lib/db/models/Media'
import '@/lib/db/models/User'
import CheckoutFormClient from './CheckoutFormClient'
import { availablePaymentPlans, courseUsesBatches } from '@/lib/subscriptions/billing'
import { safeId } from '@/lib/db/safeId'

type Props = {
  params: Promise<{ courseId: string }>
  searchParams: Promise<{ batch?: string; plan?: string; lang?: string }>
}

export const dynamic = 'force-dynamic'

export default async function CheckoutPage({ params, searchParams }: Props) {
  const { courseId } = await params
  const selection = await searchParams
  await connectToDatabase()

  const course = await Course.findById(safeId(courseId))
    .populate('category')
    .populate('instructor')
    .populate('thumbnail')
    .lean() as any

  if (!course || course.status !== 'published') notFound()

  const classCount = await Lesson.countDocuments({ course: course._id })
  const bn = selection.lang !== 'en'
  const levels = {
    all: bn ? 'সব লেভেল' : 'All levels',
    beginner: bn ? 'নতুনদের জন্য' : 'Beginner',
    intermediate: bn ? 'ইন্টারমিডিয়েট' : 'Intermediate',
    advanced: bn ? 'অ্যাডভান্সড' : 'Advanced',
  }

  const serializedCourse = {
    classCount,
    levelLabel: levels[(course.level as keyof typeof levels) || 'all'] || levels.all,
    id: course._id.toString(),
    slug: course.slug || '',
    title: localizeCourseDoc(course, bn ? 'bn' : 'en').title || course.title || '',
    summary: localizeCourseDoc(course, bn ? 'bn' : 'en').summary || course.summary || '',
    plans: availablePaymentPlans(course),
    requiresBatch: courseUsesBatches(course),
    imageUrl:
      course.thumbnail?.sizes?.card?.url ??
      course.thumbnail?.sizes?.hero?.url ??
      course.thumbnail?.url ??
      '',
    instructorName: course.instructor?.name || 'Expert Instructor',
    categoryName: course.category?.name || '',
  }

  return (
    <div className="min-h-screen bg-zinc-50/50">
      <CheckoutFormClient course={serializedCourse} initialSelection={selection} />
    </div>
  )
}
