'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Swal from 'sweetalert2'
import {
  FiBookOpen,
  FiCheck,
  FiClock,
  FiTrash2,
  FiX,
  FiMessageSquare,
  FiSearch,
  FiStar,
  FiUser,
} from 'react-icons/fi'
import { formatBdDate } from '@/lib/bdTime'

type ReviewStatus = 'pending' | 'approved' | 'rejected'

interface TeacherReviewItem {
  id: string
  /** Course review id for the student's whole review pack; null if missing. */
  packId: string | null
  instructorName: string | null
  studentName: string
  courseTitle: string
  rating: number
  comment: string
  status: ReviewStatus
  createdAt: string
}

const statusStyles: Record<ReviewStatus, { label: string; classes: string }> = {
  pending: {
    label: 'Pending',
    classes: 'bg-amber-50 text-amber-600 border border-amber-200',
  },
  approved: {
    label: 'Published',
    classes: 'bg-emerald-50 text-emerald-600 border border-emerald-200',
  },
  rejected: {
    label: 'Rejected',
    classes: 'bg-rose-50 text-rose-600 border border-rose-200',
  },
}

function StarDisplay({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <FiStar
          key={s}
          className={`h-4.5 w-4.5 ${
            s <= rating ? 'text-amber-500 fill-amber-500' : 'text-slate-300'
          }`}
        />
      ))}
    </div>
  )
}

function getInitials(name: string) {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .substring(0, 2)
}

export default function TeacherMyReviewsPage() {
  const [reviews, setReviews] = useState<TeacherReviewItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | ReviewStatus>('all')
  const [courseFilter, setCourseFilter] = useState('all')
  const [canModerate, setCanModerate] = useState(false)
  const [scope, setScope] = useState<'mine' | 'all'>('mine')
  // Pack currently being updated, so its buttons show progress.
  const [busyPack, setBusyPack] = useState<string | null>(null)

  async function load() {
    try {
      const res = await fetch('/api/instructor/reviews', { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load reviews.')
      setReviews(data.docs || [])
      setCanModerate(Boolean(data.canModerate))
      setScope(data.scope === 'all' ? 'all' : 'mine')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load reviews.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  async function moderate(review: TeacherReviewItem, action: 'approved' | 'rejected' | 'delete') {
    if (!review.packId) return
    if (action === 'delete') {
      const confirm = await Swal.fire({
        icon: 'warning',
        title: 'Delete this review?',
        text: `${review.studentName}'s course review and teacher reviews for ${review.courseTitle} will be deleted permanently. This cannot be undone.`,
        showCancelButton: true,
        confirmButtonText: 'Delete permanently',
        cancelButtonText: 'Keep',
        confirmButtonColor: '#E61C24',
      })
      if (!confirm.isConfirmed) return
    }

    setBusyPack(review.packId)
    try {
      const res =
        action === 'delete'
          ? await fetch(`/api/admin/reviews/packs?reviewId=${encodeURIComponent(review.packId)}`, { method: 'DELETE' })
          : await fetch('/api/admin/reviews/moderate', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ reviewId: review.packId, status: action }),
            })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Could not update the review.')
      await load()
    } catch (err: unknown) {
      Swal.fire({
        icon: 'error',
        title: 'Not updated',
        text: err instanceof Error ? err.message : 'Could not update the review.',
        confirmButtonColor: '#E61C24',
      })
    } finally {
      setBusyPack(null)
    }
  }

  const courses = useMemo(() => {
    return Array.from(new Set(reviews.map((r) => r.courseTitle))).sort()
  }, [reviews])

  const filtered = useMemo(() => {
    return reviews.filter((r) => {
      const matchStatus = statusFilter === 'all' || r.status === statusFilter
      const matchCourse = courseFilter === 'all' || r.courseTitle === courseFilter
      const q = search.trim().toLowerCase()
      const matchSearch =
        !q ||
        r.studentName.toLowerCase().includes(q) ||
        r.courseTitle.toLowerCase().includes(q) ||
        r.comment.toLowerCase().includes(q)
      return matchStatus && matchCourse && matchSearch
    })
  }, [reviews, search, statusFilter, courseFilter])

  const avgRating =
    reviews.length === 0
      ? 0
      : reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length

  const approvedCount = reviews.filter((r) => r.status === 'approved').length
  const pendingCount = reviews.filter((r) => r.status === 'pending').length

  const formatDate = (dateStr: string) => formatBdDate(dateStr)

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 border-4 border-[#E61C24] border-t-transparent rounded-full animate-spin" />
          <p className="text-base font-bold text-slate-600">Loading your reviews...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="px-6 py-8 space-y-6 container mx-auto">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2 select-none">
          <FiStar className="text-[#E61C24] h-7 w-7" />
          {scope === 'all' ? 'Teacher Reviews' : 'Student Reviews About Me'}
        </h1>
        <p className="text-base font-semibold text-slate-500 mt-1 select-none">
          {scope === 'all'
            ? 'Feedback students left for every teacher after finishing a course.'
            : 'Feedback students submitted after completing courses you teach.'}
        </p>
      </div>

      <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-base font-semibold text-slate-600">
        {canModerate
          ? 'Approve, reject or delete works on the student’s whole review: their course review and all of their teacher reviews for that course change together.'
          : 'This page is view-only. An admin can approve, reject or delete reviews, or give you the “Moderate My Reviews” permission.'}
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg font-bold text-base">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm flex items-center gap-4">
          <div className="h-11 w-11 rounded-lg bg-[#E61C24]/10 border border-[#E61C24]/20 flex items-center justify-center text-[#E61C24] shrink-0">
            <FiMessageSquare className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-semibold text-slate-500">Total Reviews</p>
            <p className="text-2xl font-bold text-slate-800">{reviews.length}</p>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm flex items-center gap-4">
          <div className="h-11 w-11 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
            <FiStar className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-semibold text-slate-500">Average Rating</p>
            <p className="text-2xl font-bold text-slate-800">
              {avgRating.toFixed(1)}
              <span className="text-base font-semibold text-slate-400"> / 5</span>
            </p>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm flex items-center gap-4">
          <div className="h-11 w-11 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shrink-0">
            <FiClock className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-semibold text-slate-500">Published / Pending</p>
            <p className="text-2xl font-bold text-slate-800">
              {approvedCount}
              <span className="text-base font-semibold text-slate-400"> / {pendingCount}</span>
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm flex flex-col lg:flex-row lg:items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <FiSearch className="absolute left-3.5 top-3.5 text-slate-400 h-5 w-5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student, course, or comment..."
            className="w-full bg-slate-50 border border-slate-200 focus:border-[#E61C24]/80 focus:ring-1 focus:ring-[#E61C24]/80 text-slate-800 rounded-lg pl-10 pr-4 py-2.5 text-base font-semibold outline-none transition-colors"
          />
        </div>

        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="px-4 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-base font-semibold text-slate-800 outline-none focus:border-[#E61C24]/80 cursor-pointer"
        >
          <option value="all">All Courses</option>
          {courses.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <div className="flex flex-wrap gap-2">
          {(['all', 'approved', 'pending', 'rejected'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-3.5 py-2 rounded-lg text-base font-bold border transition-colors cursor-pointer ${
                statusFilter === s
                  ? 'bg-[#E61C24] text-white border-[#E61C24]'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
              }`}
            >
              {s === 'all' ? 'All' : statusStyles[s].label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-800">Incoming Feedback</h2>
          <span className="text-base font-bold text-[#E61C24] bg-[#E61C24]/10 px-3 py-1 rounded-lg">
            {filtered.length} shown
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3 max-w-md mx-auto">
            <FiMessageSquare className="mx-auto h-10 w-10 text-slate-300" />
            <p className="text-lg font-bold text-slate-800">No reviews found</p>
            <p className="text-base font-semibold text-slate-500 leading-relaxed">
              When students complete your courses and submit teacher reviews, they will appear
              here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filtered.map((review) => {
              const status = statusStyles[review.status]
              return (
                <li
                  key={review.id}
                  className="p-6 space-y-4 hover:bg-slate-50/50 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="h-11 w-11 rounded-full bg-[#0A163A] text-white flex items-center justify-center text-sm font-bold shrink-0">
                        {getInitials(review.studentName)}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <p className="text-base font-bold text-slate-800 flex items-center gap-2">
                          <FiUser className="h-4 w-4 text-slate-400 shrink-0" />
                          {review.studentName}
                        </p>
                        <p className="text-base font-semibold text-slate-500 flex items-center gap-2">
                          <FiBookOpen className="h-4 w-4 text-slate-400 shrink-0" />
                          <span className="truncate">{review.courseTitle}</span>
                        </p>
                        {scope === 'all' && review.instructorName && (
                          <p className="text-base font-semibold text-slate-500">
                            About: <span className="text-slate-700">{review.instructorName}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      <StarDisplay rating={review.rating} />
                      <span
                        className={`inline-flex items-center px-3 py-1 rounded-lg text-sm font-bold ${status.classes}`}
                      >
                        {status.label}
                      </span>
                    </div>
                  </div>

                  <p className="text-base font-semibold text-slate-600 leading-relaxed italic">
                    &ldquo;{review.comment}&rdquo;
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-base font-semibold text-slate-400">
                      Submitted {formatDate(review.createdAt)}
                    </p>
                    {canModerate && (
                      review.packId ? (
                        <div className="flex flex-wrap gap-2">
                          {review.status !== 'approved' && (
                            <button
                              type="button"
                              disabled={busyPack === review.packId}
                              onClick={() => moderate(review, 'approved')}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-base font-bold text-white disabled:opacity-60 cursor-pointer"
                            >
                              <FiCheck className="h-4 w-4" /> Approve
                            </button>
                          )}
                          {review.status !== 'rejected' && (
                            <button
                              type="button"
                              disabled={busyPack === review.packId}
                              onClick={() => moderate(review, 'rejected')}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:border-slate-300 px-3.5 py-2 text-base font-bold text-slate-700 disabled:opacity-60 cursor-pointer"
                            >
                              <FiX className="h-4 w-4" /> Reject
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyPack === review.packId}
                            onClick={() => moderate(review, 'delete')}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 px-3.5 py-2 text-base font-bold text-rose-600 disabled:opacity-60 cursor-pointer"
                          >
                            <FiTrash2 className="h-4 w-4" /> Delete
                          </button>
                        </div>
                      ) : (
                        <p className="text-base font-semibold text-slate-500">
                          No course review yet, so there is nothing to approve.
                        </p>
                      )
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
