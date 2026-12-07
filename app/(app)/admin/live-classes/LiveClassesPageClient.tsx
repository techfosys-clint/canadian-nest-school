'use client'

import React, { useState, useEffect } from 'react'
import { FiRadio, FiRefreshCw, FiExternalLink } from 'react-icons/fi'
import Swal from 'sweetalert2'
import { liveClassPhase, orderLiveClasses } from '@/lib/liveClasses/order'

interface LiveLesson {
  id: string
  courseId: string
  batchId: string | null
  batchName: string | null
  order: number | null
  title: string
  slug: string
  courseTitle: string
  livePlatform: string
  liveUrl: string
  liveDate: string | null
  duration: number
  autoGenerateZoom: boolean
}

export default function LiveClassesPageClient() {
  const [lessons, setLessons] = useState<LiveLesson[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [now] = useState(() => Date.now())

  // Teachers pick a course, then a batch, to see just that class list.
  const [courseFilter, setCourseFilter] = useState('')
  const [batchFilter, setBatchFilter] = useState('')

  const hasEnded = (lesson: LiveLesson) => liveClassPhase(lesson, now) === 'ended'

  const courseOptions = [...new Map(lessons.map((l) => [l.courseId, l.courseTitle])).entries()]
    .sort((a, b) => a[1].localeCompare(b[1]))
  const batchOptions = [...new Map(
    lessons
      .filter((l) => l.courseId === courseFilter && l.batchId)
      .map((l) => [l.batchId as string, l.batchName || 'Batch']),
  ).entries()]
  const hasDefaultDelivery = lessons.some((l) => l.courseId === courseFilter && !l.batchId)

  const filteredLessons = lessons.filter((l) =>
    (!courseFilter || l.courseId === courseFilter) &&
    (!batchFilter || (batchFilter === 'all-batches' ? !l.batchId : l.batchId === batchFilter)),
  )
  // Upcoming (soonest first), then ended (latest first), then not yet scheduled.
  const orderedLessons = orderLiveClasses(filteredLessons, now)
  const upcomingCount = filteredLessons.filter((l) => liveClassPhase(l, now) === 'upcoming').length
  const endedCount = filteredLessons.filter((l) => liveClassPhase(l, now) === 'ended').length
  const unscheduledCount = filteredLessons.length - upcomingCount - endedCount

  async function fetchLiveLessons() {
    try {
      const res = await fetch('/api/admin/live-classes', { cache: 'no-store' })
      const data = await res.json()
      if (data.success) {
        setLessons(data.liveLessons)
      } else {
        throw new Error(data.error)
      }
    } catch (err: any) {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: err.message || 'Failed to load live sessions.',
        background: '#ffffff',
        color: '#1a1a1a',
      })
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    fetchLiveLessons()
  }, [])

  const handleRefresh = () => {
    setRefreshing(true)
    fetchLiveLessons()
  }

  return (
    <div className="px-6 py-8 space-y-6 container mx-auto">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200/40 pb-4">
        <div>
          <h1 className="text-3xl font-bold font-display text-slate-800">Scheduled Live Classes</h1>
          <p className="text-base font-semibold text-slate-500 mt-1">
            Coordinate and launch your upcoming active interactive lectures and meetings
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-slate-200 hover:border-slate-300 text-slate-600 hover:text-slate-800 font-semibold text-base transition-all duration-200 cursor-pointer disabled:opacity-50"
        >
          <FiRefreshCw className={`h-4.5 w-4.5 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh Registry
        </button>
      </div>

      {/* Live classes container */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-16 text-center">
            <div className="h-10 w-10 border-2 border-[#E61C24] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-base font-semibold text-slate-400 mt-4">Loading active scheduled logs...</p>
          </div>
        ) : lessons.length === 0 ? (
          <div className="p-16 text-center space-y-4">
            <FiRadio className="h-10 w-10 text-slate-300 mx-auto animate-pulse" />
            <p className="text-base font-semibold text-slate-400">
              No live classes are scheduled at this time.
            </p>
          </div>
        ) : (
          <div>
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-wrap items-end gap-3">
                <label className="grid gap-1 text-base font-semibold text-slate-600">
                  Course
                  <select
                    value={courseFilter}
                    onChange={(e) => { setCourseFilter(e.target.value); setBatchFilter('') }}
                    className="min-w-56 rounded-lg border border-slate-200 bg-white px-3 py-2 text-base font-semibold text-slate-800"
                  >
                    <option value="">All courses</option>
                    {courseOptions.map(([id, title]) => (
                      <option key={id} value={id}>{title}</option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-base font-semibold text-slate-600">
                  Batch
                  <select
                    value={batchFilter}
                    onChange={(e) => setBatchFilter(e.target.value)}
                    disabled={!courseFilter}
                    title={courseFilter ? undefined : 'Choose a course first'}
                    className="min-w-48 rounded-lg border border-slate-200 bg-white px-3 py-2 text-base font-semibold text-slate-800 disabled:bg-slate-100 disabled:text-slate-400"
                  >
                    <option value="">{courseFilter ? 'All batches' : 'Choose a course first'}</option>
                    {batchOptions.map(([id, name]) => (
                      <option key={id} value={id}>{name}</option>
                    ))}
                    {hasDefaultDelivery && batchOptions.length > 0 && (
                      <option value="all-batches">Shared (no batch date)</option>
                    )}
                  </select>
                </label>
              </div>
              <p className="text-base font-bold text-slate-500 tabular-nums">
                Upcoming ({upcomingCount}) · Ended ({endedCount}) · Not scheduled ({unscheduledCount})
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-base">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold text-base uppercase tracking-wider font-display">
                    <th className="px-6 py-3.5">Live Class Topic</th>
                    <th className="px-6 py-3.5">Course &amp; Batch</th>
                    <th className="px-6 py-3.5">Scheduled Date & Time</th>
                    <th className="px-6 py-3.5 text-center">Platform</th>
                    <th className="px-6 py-3.5 text-right w-32">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                  {orderedLessons.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-base font-semibold text-slate-500">
                        No live classes for this course and batch yet.
                      </td>
                    </tr>
                  )}
                  {orderedLessons.map((lesson) => {
                    const dateObj = lesson.liveDate ? new Date(lesson.liveDate) : null
                    const formattedDate = dateObj
                      ? dateObj.toLocaleString('en-BD', {
                          weekday: 'short',
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: true,
                          timeZone: 'Asia/Dhaka'
                        })
                      : 'Not Scheduled'

                    const isUpcoming = dateObj ? dateObj.getTime() > now : false
                    const isEnded = hasEnded(lesson)

                    return (
                      <tr key={lesson.id} className={`hover:bg-slate-50 transition-colors ${isEnded ? 'opacity-60' : ''}`}>
                        {/* Topic */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <span className="h-8 w-8 rounded-lg bg-rose-50 border border-rose-200 text-rose-500 flex items-center justify-center shrink-0">
                              <FiRadio className="h-4.5 w-4.5 animate-pulse" />
                            </span>
                            <div>
                              <p className="font-bold text-slate-800 text-base leading-snug line-clamp-1">{lesson.title}</p>
                            </div>
                          </div>
                        </td>
                        {/* Course */}
                        <td className="px-6 py-4 text-slate-600 text-base">
                          {lesson.courseTitle}
                          {lesson.batchName && (
                            <span className="block text-slate-500 font-normal">{lesson.batchName}</span>
                          )}
                        </td>
                        {/* Scheduled Date */}
                        <td className="px-6 py-4 text-base">
                          <div className="flex items-center gap-2">
                            <span className={`h-2.5 w-2.5 rounded-full ${isUpcoming ? 'bg-amber-500 animate-pulse' : 'bg-slate-300'}`} />
                            <span className="text-slate-700 font-bold">{formattedDate}</span>
                          </div>
                        </td>
                        {/* Platform */}
                        <td className="px-6 py-4 text-center">
                          <span className="inline-flex px-2.5 py-1 rounded text-base font-bold uppercase bg-indigo-50 text-indigo-600 border border-indigo-200 select-none">
                            {lesson.livePlatform}
                          </span>
                        </td>
                        {/* Action */}
                        <td className="px-6 py-4 text-right">
                          {isEnded ? (
                            <span className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg bg-slate-100 border border-slate-200 text-slate-500 text-base font-bold whitespace-nowrap select-none">
                              Ended
                            </span>
                          ) : lesson.liveUrl ? (
                            <a
                              href={lesson.liveUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-lg bg-[#E61C24] hover:bg-[#CC181F] active:scale-[0.98] text-white font-bold text-base transition-all shadow-md shadow-[#E61C24]/15 whitespace-nowrap cursor-pointer border-none"
                            >
                              Join Session
                              <FiExternalLink className="h-4 w-4" />
                            </a>
                          ) : (
                            <span className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg bg-slate-100/40 border border-slate-200 text-slate-400 text-base font-bold whitespace-nowrap select-none">
                              Link Pending
                            </span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
