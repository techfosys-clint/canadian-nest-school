'use client';

import AdminAssetInput from '@/components/AdminAssetInput';
import { availablePaymentPlans } from '@/lib/subscriptions/billing';
import { paymentPlanLabels, paymentPlanTypes, type PaymentPlan } from '@/lib/subscriptions/plans';

import AdminDateField from '@/components/admin/AdminDateField';
import BatchDetailsEditor from '@/components/admin/BatchDetailsEditor';
import { sortByCurriculum } from '@/lib/lessons/sequence';
import InstructorMultiSelect from '@/components/admin/InstructorMultiSelect';
import AdminDateTimeField from '@/components/admin/AdminDateTimeField';
import type { MediaItem } from '@/components/MediaPickerModal';
import MediaPickerModal from '@/components/MediaPickerModal';
import RichTextEditor from '@/components/RichTextEditor';
import { formatBdDate, parseBdDate, parseBdDateEndOfDay } from '@/lib/bdTime';
import { parseJsonResponse } from '@/lib/safeJson';
import {
  addDays,
  getSubscriptionAccessSnapshot,
} from '@/lib/subscriptions/billing';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useRef, useState } from 'react';
import {
  FiArrowDown,
  FiArrowUp,
  FiCalendar,
  FiCheck,
  FiCheckCircle,
  FiEdit2,
  FiHelpCircle,
  FiImage,
  FiInfo,
  FiPlus,
  FiRadio,
  FiSearch,
  FiTrash2,
  FiUploadCloud,
  FiUser,
  FiUsers,
  FiVideo,
  FiX,
} from 'react-icons/fi';
import Swal from 'sweetalert2';
import {
  buildCourseDuration,
  DURATION_UNITS,
  parseCourseDuration,
  type DurationUnit,
} from '@/lib/courseDuration';

interface CategoryOption {
  id: string;
  name: string;
}

interface InstructorOption {
  id: string;
  name: string;
  email: string;
}

interface CourseFormProps {
  initialData?: any;
  categories: CategoryOption[];
  instructors: InstructorOption[];
  user: {
    id: string;
    role: 'admin' | 'staff' | 'instructor';
  };
}

export default function CourseFormClient({
  initialData,
  categories: categoriesOptions,
  instructors: instructorsOptions,
  user,
}: CourseFormProps) {
  const router = useRouter();
  const isEditMode = !!initialData;

  // State parameters matching course schema
  const [title, setTitle] = useState(initialData?.title || '');
  const [titleBn, setTitleBn] = useState(initialData?.titleBn || '');
  const [slug, setSlug] = useState(initialData?.slug || '');
  const [summary, setSummary] = useState(initialData?.summary || '');
  const [summaryBn, setSummaryBn] = useState(initialData?.summaryBn || '');
  const [description, setDescription] = useState(
    typeof initialData?.description === 'string'
      ? initialData.description
      : typeof initialData?.description === 'object' &&
          initialData?.description !== null
        ? JSON.stringify(initialData.description) // legacy fallback
        : '',
  );
  const [descriptionBn, setDescriptionBn] = useState(
    typeof initialData?.descriptionBn === 'string'
      ? initialData.descriptionBn
      : typeof initialData?.descriptionBn === 'object' &&
          initialData?.descriptionBn !== null
        ? JSON.stringify(initialData.descriptionBn)
        : '',
  );
  const [price] = useState<number | ''>(initialData?.price ?? '');
  const [billingType] = useState<
    'one_time' | 'monthly' | 'two_month' | 'quarterly'
  >(initialData?.billingType ?? 'one_time');
  const [monthlyFee] = useState<number | ''>(
    initialData?.monthlyFee ?? '',
  );
  const [twoMonthFee] = useState<number | ''>(
    initialData?.twoMonthFee ?? '',
  );
  const [quarterlyFee] = useState<number | ''>(
    initialData?.quarterlyFee ?? '',
  );
  const [paymentPlans, setPaymentPlans] = useState<PaymentPlan[]>(() =>
    availablePaymentPlans(initialData ?? {}),
  );
  const isRecurringBilling = paymentPlans.some(plan => plan.type !== 'one_time');
  const updatePlan = (type: PaymentPlan['type'], fields: Partial<PaymentPlan>) =>
    setPaymentPlans(plans => plans.map(plan => plan.type === type ? { ...plan, ...fields } : plan));
  const [lateFeeEnabled, setLateFeeEnabled] = useState(
    !!initialData?.lateFeeEnabled,
  );
  const [lateFeeAmount, setLateFeeAmount] = useState<number | ''>(
    initialData?.lateFeeAmount ?? 0,
  );
  const [noticeStartOffsetDays, setNoticeStartOffsetDays] = useState(
    initialData?.noticeStartOffsetDays ?? 5,
  );
  const [smsReminderEnabled, setSmsReminderEnabled] = useState(
    initialData?.smsReminderEnabled !== false,
  );
  const [smsOffsetsText, setSmsOffsetsText] = useState<string>(
    Array.isArray(initialData?.smsOffsetDaysBeforeEnd)
      ? initialData.smsOffsetDaysBeforeEnd.join(', ')
      : '5, 3, 1',
  );
  const [smsMaxMessages, setSmsMaxMessages] = useState(
    initialData?.smsMaxMessagesPerPeriod ?? 3,
  );
  const [noticeEndOffsetDays, setNoticeEndOffsetDays] = useState(
    initialData?.noticeEndOffsetDays ?? 2,
  );
  const [blockOffsetDays, setBlockOffsetDays] = useState(
    initialData?.blockOffsetDays ?? 2,
  );
  // Duration is edited as number + unit and saved as text like "14 hours".
  const [durationAmount, setDurationAmount] = useState(
    () => parseCourseDuration(initialData?.duration).amount,
  );
  const [durationUnit, setDurationUnit] = useState<DurationUnit>(
    () => parseCourseDuration(initialData?.duration).unit,
  );
  const duration = buildCourseDuration(durationAmount, durationUnit);
  const [level, setLevel] = useState<string>(initialData?.level || 'all');
  const [categories, setCategories] = useState<string[]>(
    initialData?.categories?.map((c: any) => c._id || c) ||
      (initialData?.category
        ? [initialData.category._id || initialData.category]
        : []),
  );
  const [instructors, setInstructors] = useState<string[]>(
    initialData?.instructors?.map((i: any) => i._id || i) ||
      (initialData?.instructor
        ? [initialData.instructor._id || initialData.instructor]
        : user.role === 'instructor'
          ? [user.id]
          : []),
  );
  const [status, setStatus] = useState<string>(initialData?.status || 'draft');

  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedInstructor, setSelectedInstructor] = useState('');

  const handleAddCategory = () => {
    if (selectedCategory && !categories.includes(selectedCategory)) {
      setCategories([...categories, selectedCategory]);
    }
    setSelectedCategory('');
  };
  const handleRemoveCategory = (id: string) => {
    setCategories(categories.filter((c) => c !== id));
  };

  const handleAddInstructor = () => {
    if (selectedInstructor && !instructors.includes(selectedInstructor)) {
      setInstructors([...instructors, selectedInstructor]);
    }
    setSelectedInstructor('');
  };
  const handleRemoveInstructor = (id: string) => {
    setInstructors(instructors.filter((i) => i !== id));
  };

  // Thumbnail state (either Mongoose ID or populated Media doc)
  const [thumbnailId, setThumbnailId] = useState<string>(
    initialData?.thumbnail?._id || initialData?.thumbnail || '',
  );
  const [thumbnailUrl, setThumbnailUrl] = useState<string>(
    initialData?.thumbnail?.url || '',
  );
  const [thumbnailAlt, setThumbnailAlt] = useState<string>(
    initialData?.thumbnail?.alt || '',
  );
  const [trailerVideoUrl, setTrailerVideoUrl] = useState(
    initialData?.trailerVideoUrl || '',
  );
  const [uploadingImage, setUploadingImage] = useState(false);
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [showMediaPickerForMaterial, setShowMediaPickerForMaterial] = useState<
    number | null
  >(null);
  const thumbnailFileRef = useRef<HTMLInputElement>(null);

  // Outcomes & Prerequisites Lists
  const [whatYouWillLearn, setWhatYouWillLearn] = useState<
    Array<{ outcome: string }>
  >(initialData?.whatYouWillLearn || []);
  const [whatYouWillLearnBn, setWhatYouWillLearnBn] = useState<
    Array<{ outcome: string }>
  >(initialData?.whatYouWillLearnBn || []);
  const [requirements, setRequirements] = useState<
    Array<{ requirement: string }>
  >(initialData?.requirements || []);
  const [requirementsBn, setRequirementsBn] = useState<
    Array<{ requirement: string }>
  >(initialData?.requirementsBn || []);
  const [faqSource, setFaqSource] = useState<'global' | 'course'>(
    initialData?.faqSource === 'course' ? 'course' : 'global',
  );
  const [courseFaqs, setCourseFaqs] = useState<
    Array<{
      question: string;
      answer: string;
      questionBn?: string;
      answerBn?: string;
    }>
  >(initialData?.courseFaqs || []);
  const [modules, setModules] = useState<string[]>(initialData?.modules || []);
  // The module list as last saved: lessons can only be added to a module
  // that exists on the server (new or renamed modules need a save first).
  const [savedModules, setSavedModules] = useState<string[]>(initialData?.modules || []);
  const [newModuleName, setNewModuleName] = useState('');
  const [editingModuleIndex, setEditingModuleIndex] = useState<number | null>(
    null,
  );
  const [editingModuleName, setEditingModuleName] = useState<string>('');
  // Renaming a module only changes the label in this `modules` list — the
  // lessons already assigned to it still carry the old moduleName string.
  // Track pending renames here so the save request can tell the server to
  // relabel those lessons too, otherwise the public course page keeps
  // showing the old module name.
  const [moduleRenames, setModuleRenames] = useState<
    Array<{ from: string; to: string }>
  >([]);

  const handleAddModule = () => {
    const trimmed = newModuleName.trim();
    if (!trimmed) return;
    if (modules.includes(trimmed)) {
      Swal.fire({
        icon: 'warning',
        title: 'Duplicate Module',
        text: 'This module name already exists.',
        background: '#ffffff',
        color: '#1a1a1a',
      });
      return;
    }
    setModules([...modules, trimmed]);
    setNewModuleName('');
  };

  const handleRemoveModule = (indexToRemove: number) => {
    setModules(modules.filter((_, idx) => idx !== indexToRemove));
  };

  const handleMoveModule = (index: number, direction: 'up' | 'down') => {
    const swapIndex = direction === 'up' ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= modules.length) return;
    const updated = [...modules];
    [updated[index], updated[swapIndex]] = [updated[swapIndex], updated[index]];
    setModules(updated);
  };

  const handleEditModule = (indexToEdit: number) => {
    setEditingModuleIndex(indexToEdit);
    setEditingModuleName(modules[indexToEdit]);
  };

  const handleSaveEditedModule = () => {
    if (editingModuleIndex === null) return;
    const trimmed = editingModuleName.trim();
    if (!trimmed) {
      setEditingModuleIndex(null);
      return;
    }
    if (trimmed !== modules[editingModuleIndex] && modules.includes(trimmed)) {
      Swal.fire({
        icon: 'warning',
        title: 'Duplicate Module',
        text: 'This module name already exists.',
        background: '#ffffff',
        color: '#1a1a1a',
      });
      return;
    }
    const oldName = modules[editingModuleIndex];
    const updatedModules = [...modules];
    updatedModules[editingModuleIndex] = trimmed;
    setModules(updatedModules);
    if (trimmed !== oldName) {
      setModuleRenames((prev) => [
        // Collapse a chain of renames on the same module within one edit
        // session (A -> B -> C) into a single A -> C mapping.
        ...prev.filter((r) => r.to !== oldName),
        {
          from: prev.find((r) => r.to === oldName)?.from || oldName,
          to: trimmed,
        },
      ]);
    }
    setEditingModuleIndex(null);
  };

  const [studyMaterials, setStudyMaterials] = useState<
    Array<{
      title: string;
      url: string;
      materialType: 'pdf' | 'epub' | 'link' | 'other';
      coverImage?: string;
      batch?: string;
    }>
  >(initialData?.studyMaterials || []);
  const [uploadingStates, setUploadingStates] = useState<
    Record<number, boolean>
  >({});
  const [uploadingCoverStates, setUploadingCoverStates] = useState<
    Record<number, boolean>
  >({});

  // SEO accordion
  const [metaTitle, setMetaTitle] = useState(initialData?.seo?.metaTitle || '');
  const [metaDescription, setMetaDescription] = useState(
    initialData?.seo?.metaDescription || '',
  );
  const [keywords, setKeywords] = useState(initialData?.seo?.keywords || '');
  const [seoOpen, setSeoOpen] = useState(false);

  // Tracks the persisted course ID once this draft has been saved at least
  // once — starts as the real ID in edit mode, or null for a brand-new
  // course that hasn't been saved yet.
  const [savedCourseId, setSavedCourseId] = useState<string | null>(
    initialData?._id || null,
  );

  // Curriculum lessons (available once the course has been saved at least once)
  interface LessonSummary {
    id: string;
    title: string;
    order: number;
    lessonType: 'recorded' | 'live' | 'quiz' | 'assignment';
    duration: number;
    moduleName: string;
    moduleOrder?: number;
    isPreviewable: boolean;
    /** false = this lesson only exists for specific batches. */
    hasDefaultDelivery: boolean;
    batchId: string | null;
    batchSettings: {
      batch: string;
      order: number;
      duration: number;
      lessonType: LessonSummary['lessonType'];
    }[];
  }
  const [lessons, setLessons] = useState<LessonSummary[]>([]);
  const [lessonsLoading, setLessonsLoading] = useState(false);

  useEffect(() => {
    if (!savedCourseId) return;
    setLessonsLoading(true);
    fetch(`/api/admin/lessons?courseId=${savedCourseId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.success && data.data?.lessons) {
          setLessons(
            data.data.lessons
              .map((l: any) => ({
                id: l._id?.toString?.() || String(l._id),
                title: l.title,
                order: l.order,
                lessonType: l.lessonType,
                duration: l.duration,
                moduleName: l.moduleName || 'General Module',
                moduleOrder: l.moduleOrder ?? undefined,
                isPreviewable: Boolean(l.isPreviewable),
                hasDefaultDelivery: l.hasDefaultDelivery !== false,
                batchSettings: l.batchSettings ?? [],
                batchId: l.batch
                  ? l.batch.toString?.() || String(l.batch)
                  : null,
              }))
              .sort((a: LessonSummary, b: LessonSummary) => a.order - b.order),
          );
        }
      })
      .catch(console.error)
      .finally(() => setLessonsLoading(false));
  }, [savedCourseId]);

  // ── Batches (intake groups, available once the course has been saved) ──
  interface BatchStudent {
    _id: string;
    name: string;
    email: string;
  }
  interface BatchItem {
    _id: string;
    name: string;
    instructor: { _id: string; name: string } | null;
    instructors?: { _id: string; name: string }[];
    startDate: string;
    endDate: string;
    firstClassAt?: string;
    classSchedule?: string;
    orientationDate?: string;
    joinOpensAt: string | null;
    joinClosesAt: string | null;
    status: 'upcoming' | 'active' | 'completed';
    students: BatchStudent[];
    maxStudents: number;
    isAcceptingStudents: boolean;
    isJoinWindowOpen?: boolean;
    isOpenForEnrollment?: boolean;
  }

  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [batchesLoading, setBatchesLoading] = useState(false);
  const [courseStudents, setCourseStudents] = useState<BatchStudent[]>([]);

  // Add-batch inline form
  const [showAddBatchForm, setShowAddBatchForm] = useState(false);
  const [newBatchName, setNewBatchName] = useState('');
  const [newBatchInstructors, setNewBatchInstructors] = useState<string[]>(
    user.role === 'instructor' ? [user.id] : [],
  );
  const [newBatchStart, setNewBatchStart] = useState('');
  const [newBatchEnd, setNewBatchEnd] = useState('');
  const [newBatchSchedule, setNewBatchSchedule] = useState('');
  const [newBatchFirstClass, setNewBatchFirstClass] = useState('');
  const [newBatchOrientation, setNewBatchOrientation] = useState('');
  const [newBatchJoinOpens, setNewBatchJoinOpens] = useState('');
  const [newBatchJoinCloses, setNewBatchJoinCloses] = useState('');
  const [newBatchMax, setNewBatchMax] = useState<number | ''>(0);

  // Inline batch detail / student manager panel
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [batchActionMsg, setBatchActionMsg] = useState('');

  const fetchBatches = React.useCallback(() => {
    if (!savedCourseId) return;
    setBatchesLoading(true);
    fetch(`/api/admin/batches?course=${savedCourseId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.success && data.batches) {
          setBatches(
            data.batches.map((b: any) => ({
              _id: b._id,
              name: b.name,
              instructor: b.instructor,
              instructors: b.instructors || [],
              startDate: b.startDate,
              endDate: b.endDate,
              classSchedule: b.classSchedule,
              firstClassAt: b.firstClassAt,
              orientationDate: b.orientationDate,
              joinOpensAt: b.joinOpensAt || null,
              joinClosesAt: b.joinClosesAt || null,
              status: b.status,
              students: b.students || [],
              maxStudents: b.maxStudents || 0,
              isAcceptingStudents: b.isAcceptingStudents,
              isJoinWindowOpen: b.isJoinWindowOpen,
              isOpenForEnrollment: b.isOpenForEnrollment,
            })),
          );
        }
      })
      .catch(console.error)
      .finally(() => setBatchesLoading(false));
  }, [savedCourseId]);

  useEffect(() => {
    fetchBatches();
  }, [fetchBatches]);

  // Students enrolled in this specific course (candidates for batch assignment)
  useEffect(() => {
    if (!savedCourseId) return;
    fetch('/api/enrollments?depth=2')
      .then((r) => r.json())
      .then((data) => {
        const docs = data.docs || [];
        const uniqueMap: Record<string, BatchStudent> = {};
        docs.forEach((d: any) => {
          if (
            d.student &&
            typeof d.student === 'object' &&
            d.course?.id === savedCourseId
          ) {
            uniqueMap[d.student._id || d.student.id] = {
              _id: d.student._id || d.student.id,
              name: d.student.name,
              email: d.student.email,
            };
          }
        });
        setCourseStudents(Object.values(uniqueMap));
      })
      .catch(console.error);
  }, [savedCourseId]);

  const handleAddBatch = async () => {
    if (!savedCourseId) return;
    if (
      !newBatchName.trim() ||
      newBatchInstructors.length === 0 ||
      !newBatchStart ||
      !newBatchEnd ||
      !newBatchJoinOpens ||
      !newBatchJoinCloses
    ) {
      Swal.fire({
        icon: 'warning',
        title: 'Missing Fields',
        text: 'Please fill in batch name, instructor, class dates, and join window.',
        background: '#ffffff',
        color: '#1a1a1a',
      });
      return;
    }

    if (parseBdDate(newBatchEnd).getTime() <= parseBdDate(newBatchStart).getTime()) {
      Swal.fire({
        icon: 'warning',
        title: 'Invalid Class Dates',
        text: 'The end date must be after the start date.',
        background: '#ffffff',
        color: '#1a1a1a',
      });
      return;
    }

    const joinOpens = parseBdDate(newBatchJoinOpens);
    const joinCloses = parseBdDateEndOfDay(newBatchJoinCloses);
    if (
      Number.isNaN(joinOpens.getTime()) ||
      Number.isNaN(joinCloses.getTime()) ||
      joinOpens.getTime() > joinCloses.getTime()
    ) {
      Swal.fire({
        icon: 'warning',
        title: 'Invalid Join Window',
        text: 'Join opens must be on or before join closes.',
        background: '#ffffff',
        color: '#1a1a1a',
      });
      return;
    }

    try {
      const res = await fetch('/api/admin/batches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newBatchName,
          course: savedCourseId,
          instructors: newBatchInstructors,
          startDate: newBatchStart,
          endDate: newBatchEnd || undefined,
          classSchedule: newBatchSchedule,
          firstClassAt: newBatchFirstClass || undefined,
          orientationDate: newBatchOrientation || undefined,
          joinOpensAt: joinOpens.toISOString(),
          joinClosesAt: joinCloses.toISOString(),
          maxStudents: newBatchMax === '' ? 0 : Number(newBatchMax),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create batch.');

      setNewBatchName('');
      setNewBatchInstructors(user.role === 'instructor' ? [user.id] : []);
      setNewBatchStart('');
      setNewBatchEnd('');
      setNewBatchSchedule('');
      setNewBatchOrientation('');
      setNewBatchFirstClass('');
      setNewBatchJoinOpens('');
      setNewBatchJoinCloses('');
      setNewBatchMax(0);
      setShowAddBatchForm(false);
      fetchBatches();

      Swal.fire({
        icon: 'success',
        title: 'Batch Created',
        timer: 1200,
        showConfirmButton: false,
        background: '#ffffff',
        color: '#1a1a1a',
      });
    } catch (err: any) {
      Swal.fire({
        icon: 'error',
        title: 'Failed to Create Batch',
        text: err.message,
        background: '#ffffff',
        color: '#1a1a1a',
      });
    }
  };

  const handleDeleteBatch = async (batchId: string) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this batch?',
    );
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/admin/batches/${batchId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete batch.');

      setBatches((prev) => prev.filter((b) => b._id !== batchId));
      if (selectedBatchId === batchId) setSelectedBatchId(null);
    } catch (err: any) {
      Swal.fire({
        icon: 'error',
        title: 'Failed to Delete Batch',
        text: err.message,
        background: '#ffffff',
        color: '#1a1a1a',
      });
    }
  };

  const handleAddStudentToBatch = async (
    batch: BatchItem,
    student: BatchStudent,
  ) => {
    if (batch.students.some((s) => s._id === student._id)) return;

    if (!batch.isAcceptingStudents) {
      setBatchActionMsg(
        `This batch is full (max ${batch.maxStudents} students).`,
      );
      setTimeout(() => setBatchActionMsg(''), 3000);
      return;
    }

    const updatedIds = [...batch.students.map((s) => s._id), student._id];
    try {
      const res = await fetch(`/api/admin/batches/${batch._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ students: updatedIds }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add student.');

      setBatchActionMsg(`Added ${student.name} to the batch.`);
      setTimeout(() => setBatchActionMsg(''), 3000);
      fetchBatches();
    } catch (err: any) {
      setBatchActionMsg(err.message || 'Failed to add student.');
      setTimeout(() => setBatchActionMsg(''), 3000);
    }
  };

  const handleRemoveStudentFromBatch = async (
    batch: BatchItem,
    studentId: string,
  ) => {
    const updatedIds = batch.students
      .map((s) => s._id)
      .filter((id) => id !== studentId);
    try {
      const res = await fetch(`/api/admin/batches/${batch._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ students: updatedIds }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to remove student.');

      setBatchActionMsg('Student removed from batch.');
      setTimeout(() => setBatchActionMsg(''), 3000);
      fetchBatches();
    } catch (err: any) {
      setBatchActionMsg(err.message || 'Failed to remove student.');
      setTimeout(() => setBatchActionMsg(''), 3000);
    }
  };

  const selectedBatch = batches.find((b) => b._id === selectedBatchId) || null;

  const availableStudentsForSelectedBatch = courseStudents.filter(
    (s) =>
      (s.name.toLowerCase().includes(studentSearchQuery.toLowerCase()) ||
        s.email.toLowerCase().includes(studentSearchQuery.toLowerCase())) &&
      !selectedBatch?.students.some((bs) => bs._id === s._id),
  );

  // Slug states
  const [slugChecking, setSlugChecking] = useState(false);
  const [slugStatus, setSlugStatus] = useState<'idle' | 'valid' | 'invalid'>(
    'idle',
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Dynamic host detection state
  const [domainOrigin, setDomainOrigin] = useState('tutorspace.com');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setDomainOrigin(window.location.host);
    }
  }, []);

  // Automatic title-to-slug generator
  const slugify = (text: string) => {
    return text
      .toString()
      .toLowerCase()
      .trim()
      .replace(/\s+/g, '-') // Replace spaces with -
      .replace(/[^\w\-]+/g, '') // Remove all non-word chars
      .replace(/\-\-+/g, '-') // Replace multiple - with single -
      .replace(/^-+/, '') // Trim - from start
      .replace(/-+$/, ''); // Trim - from end
  };

  // Handle title change and generate slug in creation mode
  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setTitle(val);
    if (!isEditMode) {
      setSlug(slugify(val));
    }
  };

  // Asynchronous Slug Check
  useEffect(() => {
    if (!slug) {
      setSlugStatus('idle');
      return;
    }

    const delayDebounce = setTimeout(async () => {
      setSlugChecking(true);
      try {
        const url = `/api/admin/courses/check-slug?slug=${slug}${
          isEditMode ? `&excludeId=${initialData._id}` : ''
        }`;
        const res = await fetch(url);
        const data = await res.json();

        if (data.available) {
          setSlugStatus('valid');
        } else {
          setSlugStatus('invalid');
        }
      } catch (err) {
        console.error('Slug validation failed:', err);
      } finally {
        setSlugChecking(false);
      }
    }, 500); // Debounce

    return () => clearTimeout(delayDebounce);
  }, [slug, isEditMode, initialData]);

  // Dynamic Lists handlers
  const handleAddOutcome = () => {
    setWhatYouWillLearn([...whatYouWillLearn, { outcome: '' }]);
  };

  const handleOutcomeChange = (index: number, val: string) => {
    const updated = [...whatYouWillLearn];
    updated[index].outcome = val;
    setWhatYouWillLearn(updated);
  };

  const handleRemoveOutcome = (index: number) => {
    setWhatYouWillLearn(whatYouWillLearn.filter((_, i) => i !== index));
  };

  const handleAddRequirement = () => {
    setRequirements([...requirements, { requirement: '' }]);
  };

  const handleRequirementChange = (index: number, val: string) => {
    const updated = [...requirements];
    updated[index].requirement = val;
    setRequirements(updated);
  };

  const handleRemoveRequirement = (index: number) => {
    setRequirements(requirements.filter((_, i) => i !== index));
  };

  const handleAddCourseFaq = () => {
    setCourseFaqs([
      ...courseFaqs,
      { question: '', answer: '', questionBn: '', answerBn: '' },
    ]);
  };
  const handleCourseFaqChange = (
    index: number,
    field: 'question' | 'answer' | 'questionBn' | 'answerBn',
    value: string,
  ) => {
    const updated = [...courseFaqs];
    updated[index] = { ...updated[index], [field]: value };
    setCourseFaqs(updated);
  };
  const handleRemoveCourseFaq = (index: number) => {
    setCourseFaqs(courseFaqs.filter((_, i) => i !== index));
  };

  const handleAddStudyMaterial = () => {
    setStudyMaterials([
      ...studyMaterials,
      { title: '', url: '', materialType: 'pdf', coverImage: '' },
    ]);
  };

  const handleStudyMaterialChange = (
    index: number,
    field: 'title' | 'url' | 'materialType' | 'batch',
    val: string,
  ) => {
    const updated = [...studyMaterials];
    updated[index] = { ...updated[index], [field]: field === 'batch' && !val ? undefined : val };
    setStudyMaterials(updated);
  };

  const handleRemoveStudyMaterial = (index: number) => {
    setStudyMaterials(studyMaterials.filter((_, i) => i !== index));
  };

  const handleStudyMaterialCoverUpload = async (
    index: number,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingCoverStates((prev) => ({ ...prev, [index]: true }));

    const formData = new FormData();
    formData.append('file', file);
    formData.append(
      'alt',
      `Cover for ${studyMaterials[index]?.title || 'Study Material'}`,
    );

    try {
      const res = await fetch('/api/admin/media/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await parseJsonResponse(res);

      if (!res.ok) {
        throw new Error(data.error || 'Failed to upload cover image.');
      }

      const updated = [...studyMaterials];
      updated[index] = { ...updated[index], coverImage: data.media.url };
      setStudyMaterials(updated);

      Swal.fire({
        icon: 'success',
        title: 'Cover Uploaded',
        text: 'Cover image saved successfully.',
        timer: 1200,
        showConfirmButton: false,
        background: '#ffffff',
        color: '#1a1a1a',
      });
    } catch (err: any) {
      Swal.fire({
        icon: 'error',
        title: 'Upload Failed',
        text: err.message || 'Could not upload cover image.',
        background: '#ffffff',
        color: '#1a1a1a',
      });
    } finally {
      setUploadingCoverStates((prev) => ({ ...prev, [index]: false }));
      e.target.value = '';
    }
  };

  const handleStudyMaterialUpload = async (
    index: number,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingStates((prev) => ({ ...prev, [index]: true }));

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/admin/study-materials/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await parseJsonResponse(res);

      if (!res.ok) {
        throw new Error(data.error || 'Failed to upload document.');
      }

      // Automatically fill the URL and detect type
      const updated = [...studyMaterials];
      updated[index].url = data.url;

      // Auto-detect type based on file extension
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (ext === 'pdf') {
        updated[index].materialType = 'pdf';
      } else if (ext === 'epub') {
        updated[index].materialType = 'epub';
      } else {
        updated[index].materialType = 'other';
      }

      // Set title if it is currently empty
      if (!updated[index].title) {
        updated[index].title =
          file.name.substring(0, file.name.lastIndexOf('.')) || file.name;
      }

      setStudyMaterials(updated);
      Swal.fire({
        icon: 'success',
        title: 'File Uploaded',
        text: `${file.name} uploaded successfully.`,
        timer: 1500,
        showConfirmButton: false,
        background: '#ffffff',
        color: '#1a1a1a',
      });
    } catch (err: any) {
      Swal.fire({
        icon: 'error',
        title: 'Upload Failed',
        text: err.message || 'Could not upload file.',
        background: '#ffffff',
        color: '#1a1a1a',
      });
    } finally {
      setUploadingStates((prev) => ({ ...prev, [index]: false }));
      e.target.value = '';
    }
  };

  // Direct file upload
  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('alt', title ? `Cover for ${title}` : '');

    try {
      const res = await fetch('/api/admin/media/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await parseJsonResponse(res);
      if (!res.ok) throw new Error(data.error || 'Failed to upload image.');
      setThumbnailId(data.media.id);
      setThumbnailUrl(data.media.url);
      setThumbnailAlt(data.media.alt);
      Swal.fire({
        icon: 'success',
        title: 'Image Uploaded',
        text: 'Cover photo processed.',
        timer: 1500,
        showConfirmButton: false,
        background: '#ffffff',
        color: '#1a1a1a',
      });
    } catch (err: any) {
      Swal.fire({
        icon: 'error',
        title: 'Upload Failed',
        text: err.message || 'Could not upload media.',
        background: '#ffffff',
        color: '#1a1a1a',
      });
    } finally {
      setUploadingImage(false);
      if (thumbnailFileRef.current) thumbnailFileRef.current.value = '';
    }
  };

  // Pick from media library
  function handleMediaPickerSelect(item: MediaItem) {
    setThumbnailId(item.id);
    setThumbnailUrl(item.url);
    setThumbnailAlt(item.alt);
  }

  // Builds the API payload from current form state
  const smsOffsets = smsOffsetsText
    .split(/[,\s]+/)
    .filter(Boolean)
    .map(Number)
    .filter((days) => Number.isInteger(days) && days >= 0);
  const exampleDue = new Date('2026-11-20T12:00:00+06:00');
  const exampleBillingType = paymentPlans.find(plan => plan.type !== 'one_time')?.type ?? billingType;
  const { noticeStartAt, noticeEndAt, blockAt } = getSubscriptionAccessSnapshot(
    { billingType: exampleBillingType, paymentStatus: 'completed', paidUntil: exampleDue },
    {
      billingType: exampleBillingType,
      paymentPlans,
      noticeStartOffsetDays,
      noticeEndOffsetDays,
      blockOffsetDays,
    },
    exampleDue,
  );
  const reminderEnd =
    noticeEndAt && blockAt
      ? new Date(Math.min(noticeEndAt.getTime(), blockAt.getTime()))
      : null;
  const smsDates = [...new Set(smsOffsets)]
    .sort((a, b) => b - a)
    .slice(0, Math.max(0, smsMaxMessages))
    .map((days) => formatBdDate(addDays(exampleDue, -days)));

  const buildPayload = () => ({
    // Bangla is primary; keep `title` populated for DB/legacy readers.
    title: title.trim() || titleBn.trim(),
    titleBn: titleBn.trim(),
    slug,
    summary,
    summaryBn: summaryBn.trim(),
    description,
    descriptionBn,
    price: Number(price) || 0,
    billingType,
    paymentPlans,
    monthlyFee: billingType === 'monthly' ? Number(monthlyFee) || 0 : undefined,
    twoMonthFee:
      billingType === 'two_month' ? Number(twoMonthFee) || 0 : undefined,
    quarterlyFee:
      billingType === 'quarterly' ? Number(quarterlyFee) || 0 : undefined,
    lateFeeEnabled: isRecurringBilling ? lateFeeEnabled : false,
    lateFeeAmount:
      isRecurringBilling && lateFeeEnabled ? Number(lateFeeAmount) || 0 : 0,
    noticeStartOffsetDays: isRecurringBilling
      ? Number(noticeStartOffsetDays) || 0
      : 5,
    noticeEndOffsetDays: isRecurringBilling
      ? Number(noticeEndOffsetDays) || 0
      : 2,
    blockOffsetDays: isRecurringBilling ? Number(blockOffsetDays) || 0 : 2,
    smsReminderEnabled: isRecurringBilling ? smsReminderEnabled : false,
    smsOffsetDaysBeforeEnd: isRecurringBilling ? smsOffsets : [],
    smsMaxMessagesPerPeriod: isRecurringBilling
      ? Number(smsMaxMessages) || 0
      : 0,
    thumbnail: thumbnailId || null,
    trailerVideoUrl: trailerVideoUrl.trim(),
    categories,
    instructors: user.role === 'instructor' ? [user.id] : instructors,
    status,
    duration,
    level,
    whatYouWillLearn: whatYouWillLearn.filter(
      (item) => item.outcome.trim() !== '',
    ),
    whatYouWillLearnBn: whatYouWillLearnBn.filter(
      (item) => item.outcome.trim() !== '',
    ),
    requirements: requirements.filter((item) => item.requirement.trim() !== ''),
    requirementsBn: requirementsBn.filter(
      (item) => item.requirement.trim() !== '',
    ),
    faqSource,
    courseFaqs: courseFaqs
      .filter((item) => {
        const hasBn =
          (item.questionBn || '').trim() !== '' &&
          (item.answerBn || '').trim() !== '';
        const hasEn = item.question.trim() !== '' && item.answer.trim() !== '';
        return hasBn || hasEn;
      })
      .map((item) => {
        const questionBn = (item.questionBn || '').trim();
        const answerBn = (item.answerBn || '').trim();
        const question = item.question.trim() || questionBn;
        const answer = item.answer.trim() || answerBn;
        return { question, answer, questionBn, answerBn };
      }),
    studyMaterials: studyMaterials.filter(
      (item) => item.title.trim() !== '' && item.url.trim() !== '',
    ),
    modules,
    moduleRenames,
    seo: {
      metaTitle,
      metaDescription,
      keywords,
    },
  });

  // Creates (POST) or updates (PUT, once savedCourseId exists) the course.
  // Used by both the explicit Save button and the "save as draft before
  // adding a lesson" flow. Returns the course ID on success, or null.
  const saveCourse = async (): Promise<string | null> => {
    const url = savedCourseId
      ? `/api/admin/courses/${savedCourseId}`
      : `/api/admin/courses`;
    const method = savedCourseId ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildPayload()),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to save course.');
    }

    const newId: string = data.data?.course?._id || savedCourseId;
    if (newId && newId !== savedCourseId) {
      setSavedCourseId(newId);
      // Switch the URL to the edit route for this now-persisted course
      // without a full page reload, so "Save" never creates a duplicate.
      router.replace(`/admin/courses/${newId}/edit`);
    }
    // Renames were just applied server-side to the underlying lessons —
    // clear the pending list so a later save doesn't try to re-apply them.
    setModuleRenames([]);
    setSavedModules(modules);
    return newId;
  };

  // Saves the course (if needed) and takes the admin to the lesson form for
  // it — lessons can only be created against a real, persisted course ID.
  const handleAddLessonClick = async (forBatchId?: string) => {
    if (!titleBn.trim() || !slug) {
      Swal.fire({
        icon: 'warning',
        title: 'Add a Title First',
        text: 'Please fill in the Bangla course title and slug before adding lessons.',
        background: '#ffffff',
        color: '#1a1a1a',
      });
      return;
    }
    if (slugStatus === 'invalid') {
      Swal.fire({
        icon: 'error',
        title: 'Invalid Slug',
        text: 'This course URL slug is already taken. Please provide a unique one.',
        background: '#ffffff',
        color: '#1a1a1a',
      });
      return;
    }

    const lessonQuery = (courseIdForLesson: string) => {
      const params = new URLSearchParams({ courseId: courseIdForLesson });
      if (forBatchId) params.set('batchId', forBatchId);
      return `/admin/lessons/new?${params.toString()}`;
    };

    if (savedCourseId) {
      router.push(lessonQuery(savedCourseId));
      return;
    }

    setIsSubmitting(true);
    try {
      const id = await saveCourse();
      if (id) router.push(lessonQuery(id));
    } catch (err: any) {
      Swal.fire({
        icon: 'error',
        title: 'Could Not Save Draft',
        text: err.message || 'Please try again.',
        background: '#ffffff',
        color: '#1a1a1a',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Form Submit handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!titleBn.trim() || !slug) {
      Swal.fire({
        icon: 'warning',
        title: 'Validation Error',
        text: 'Please complete required fields (Bangla Title, Slug). English fields are optional.',
        background: '#ffffff',
        color: '#1a1a1a',
      });
      return;
    }

    if (slugStatus === 'invalid') {
      Swal.fire({
        icon: 'error',
        title: 'Invalid Slug',
        text: 'This course URL slug is already taken. Please provide a unique one.',
        background: '#ffffff',
        color: '#1a1a1a',
      });
      return;
    }

    setIsSubmitting(true);

    try {
      await saveCourse();

      await Swal.fire({
        icon: 'success',
        title: savedCourseId ? 'Course Updated' : 'Course Created',
        text: 'Syllabus parameters saved successfully.',
        timer: 1500,
        showConfirmButton: false,
        background: '#ffffff',
        color: '#1a1a1a',
      });

      // Stay on the page (now in edit mode for this course) instead of
      // navigating away, so the admin can keep adding lessons/materials.
      router.refresh();
    } catch (err: any) {
      Swal.fire({
        icon: 'error',
        title: 'Operation Failed',
        text: err.message || 'Could not complete the write request.',
        background: '#ffffff',
        color: '#1a1a1a',
      });
    } finally {
      setIsSubmitting(false);
    }
  };


  // ── Lessons grouped by module (shown inside the Course Modules card) ──
  // A lesson's module is a name; apply renames that are not saved yet so
  // lessons stay under the module the admin is looking at.
  const lessonModuleName = (lesson: LessonSummary) =>
    moduleRenames.find((r) => r.from === lesson.moduleName)?.to ?? lesson.moduleName;
  const lessonsInModule = (modName: string) =>
    lessons
      .filter((lesson) => lessonModuleName(lesson) === modName)
      .sort((a, b) => (a.moduleOrder ?? a.order) - (b.moduleOrder ?? b.order));
  const lessonsOutsideModules = lessons.filter(
    (lesson) => !modules.includes(lessonModuleName(lesson)),
  );

  const lessonTypeLabel: Record<LessonSummary['lessonType'], string> = {
    recorded: 'Video',
    live: 'Live',
    quiz: 'Quiz',
    assignment: 'Assignment',
  };

  const renderLessonRow = (lesson: LessonSummary) => (
    <li
      key={lesson.id}
      className='flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5'
    >
      <span className='flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-base font-bold text-slate-500'>
        {lesson.moduleOrder ?? lesson.order}
      </span>
      <div className='min-w-0 flex-1'>
        <p className='truncate text-base font-semibold text-slate-800'>{lesson.title}</p>
        <p className='flex flex-wrap items-center gap-x-2 text-base text-slate-500'>
          {lesson.hasDefaultDelivery ? (
            <span className='inline-flex items-center gap-1'>
              {lesson.lessonType === 'live' ? <FiRadio className='h-4 w-4' /> : <FiVideo className='h-4 w-4' />}
              {lessonTypeLabel[lesson.lessonType] ?? lesson.lessonType} · {lesson.duration} min
            </span>
          ) : (
            <span>Batch-only lesson</span>
          )}
          {lesson.isPreviewable && (
            <span className='rounded-lg bg-emerald-50 px-2 font-semibold text-emerald-700'>Free preview</span>
          )}
        </p>
      </div>
      <Link
        href={`/admin/lessons/${lesson.id}/edit`}
        className='rounded-lg border border-slate-200 bg-slate-50 p-2 text-slate-600 transition-colors hover:bg-slate-100'
        title='Edit lesson'
        aria-label={`Edit ${lesson.title}`}
      >
        <FiEdit2 className='h-4 w-4' />
      </Link>
    </li>
  );

  const addLessonToModule = (modName: string) => {
    if (!savedCourseId || !savedModules.includes(modName)) {
      Swal.fire({
        icon: 'info',
        title: 'Save the course first',
        text: 'This module is new or renamed. Save the course, then add lessons to it.',
        background: '#ffffff',
        color: '#1a1a1a',
      });
      return;
    }
    const params = new URLSearchParams({ courseId: savedCourseId, module: modName });
    router.push(`/admin/lessons/new?${params.toString()}`);
  };

  const renderModuleLessons = (modName: string) => {
    if (!savedCourseId) return null;
    const moduleLessons = lessonsInModule(modName);
    return (
      <div className='space-y-2 border-t border-slate-200 px-4 py-3'>
        {lessonsLoading ? (
          <p className='text-base text-slate-500'>Loading lessons…</p>
        ) : moduleLessons.length === 0 ? (
          <p className='text-base text-slate-500'>No lessons in this module yet.</p>
        ) : (
          <ul className='space-y-2'>{moduleLessons.map(renderLessonRow)}</ul>
        )}
        <button
          type='button'
          onClick={() => addLessonToModule(modName)}
          className='inline-flex items-center gap-1.5 rounded-lg border border-[#E61C24]/20 bg-[#E61C24]/10 px-3 py-1.5 text-base font-semibold text-[#E61C24] transition-colors hover:bg-[#E61C24]/20'
        >
          <FiPlus className='h-4 w-4' /> Add lesson
        </button>
      </div>
    );
  };

  return (
    <form
      onSubmit={handleSubmit}
      className='container mx-auto px-6 py-8 space-y-6'
    >
      {/* Back & Heading panel */}
      <div className='flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200/40'>
        <div>
          <h1 className='text-3xl font-bold font-display text-slate-800'>
            {savedCourseId ? `Edit Course: ${title}` : 'Publish New Course'}
          </h1>
          <p className='text-base font-semibold text-slate-500 mt-1'>
            Build and optimize platform syllabus programs
          </p>
        </div>
        <button
          type='button'
          onClick={() => router.push('/admin/courses')}
          className='px-4 py-2 bg-slate-100 hover:bg-slate-100 border border-slate-200 text-slate-600 hover:text-slate-800 rounded-lg text-base font-bold transition-colors cursor-pointer'
        >
          Cancel & Back
        </button>
      </div>

      {/* Grid of inputs */}
      <div className='grid grid-cols-1 lg:grid-cols-12 gap-6'>
        {/* LEFT COLUMN (MAIN METADATA) */}
        <div className='lg:col-span-8 space-y-6'>
          {/* Main info card */}
          <div className='bg-white border border-slate-200 rounded-lg p-6 space-y-5'>
            <h2 className='text-xl font-bold text-slate-800 tracking-tight border-b border-slate-100 pb-3'>
              Course Parameters
            </h2>

            {/* English title — optional; falls back to Bangla on /en */}
            <div className='flex flex-col gap-2'>
              <label className='text-base font-bold text-slate-600'>
                Course Title (English) — optional
              </label>
              <input
                type='text'
                value={title}
                onChange={handleTitleChange}
                placeholder='e.g. Master Next.js 16 and Mongoose Database Engineering'
                className='bg-slate-100 border border-slate-200 focus:border-[#E61C24]/80 focus:ring-1 focus:ring-[#E61C24]/80 text-slate-800 rounded-lg p-3 text-base font-semibold outline-none w-full transition-colors'
              />
              <p className='text-base font-semibold text-slate-500'>
                If left empty, the English site shows the Bangla title.
              </p>
            </div>

            {/* Slug URL selector */}
            <div className='flex flex-col gap-2'>
              <label className='text-base font-bold text-slate-600'>
                URL path suffix (Slug) *
              </label>
              <div className='flex items-center gap-2'>
                <span className='text-slate-400 font-semibold select-none hidden sm:inline'>
                  {domainOrigin}/courses/
                </span>
                <input
                  type='text'
                  required
                  value={slug}
                  onChange={(e) => setSlug(slugify(e.target.value))}
                  placeholder='master-nextjs-16'
                  className='bg-slate-100 border border-slate-200 focus:border-[#E61C24]/80 focus:ring-1 focus:ring-[#E61C24]/80 text-slate-800 rounded-lg p-3 text-base font-semibold outline-none flex-1 transition-colors'
                />
              </div>
              <div className='flex items-center gap-1.5 mt-1 text-sm font-semibold'>
                {slugChecking ? (
                  <span className='text-slate-500'>
                    Checking URL availability...
                  </span>
                ) : slugStatus === 'valid' ? (
                  <span className='text-emerald-400 flex items-center gap-1'>
                    <FiCheck /> Unique slug registered. URL path suffix is
                    available!
                  </span>
                ) : slugStatus === 'invalid' ? (
                  <span className='text-rose-400 flex items-center gap-1'>
                    <FiX /> Slug is taken! This path will overwrite or conflict.
                  </span>
                ) : null}
              </div>
            </div>

            {/* Summary field */}
            <div className='flex flex-col gap-2'>
              <div className='flex items-center justify-between'>
                <label className='text-base font-bold text-slate-600'>
                  Short Summary (English) — optional
                </label>
                <span className='text-sm font-semibold text-slate-450'>
                  {summary.length}/160 characters
                </span>
              </div>
              <textarea
                rows={2}
                maxLength={160}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder='Give a quick, captivating 1-2 sentence sell for this syllabus catalog.'
                className='bg-slate-100 border border-slate-200 focus:border-[#E61C24]/80 focus:ring-1 focus:ring-[#E61C24]/80 text-slate-800 rounded-lg p-3 text-base font-semibold outline-none w-full transition-colors resize-none'
              />
            </div>

            {/* Detailed Description */}
            <RichTextEditor
              label='Detailed Description (English) — optional'
              rows={8}
              value={description}
              onChange={setDescription}
              placeholder='Write an absolute premium, highly structured syllabus overview detailing modules, targets, tools, and schedules...'
            />
          </div>

          {/* Bangla content — primary language (required) */}
          <div className='bg-white border border-[#E61C24]/20 rounded-lg p-6 space-y-5'>
            <div className='border-b border-slate-100 pb-3 space-y-1'>
              <h2 className='text-xl font-bold text-slate-800 tracking-tight'>
                Bangla content (বাংলা) — primary
              </h2>
              <p className='text-base font-semibold text-slate-500'>
                Required for the public site. English fields above are optional;
                missing English content falls back to these Bangla values.
              </p>
            </div>

            <div className='flex flex-col gap-2'>
              <label className='text-base font-bold text-slate-600'>
                Course Title (Bangla) *
              </label>
              <input
                type='text'
                required
                value={titleBn}
                onChange={(e) => setTitleBn(e.target.value)}
                placeholder='যেমন: IELTS সম্পূর্ণ প্রস্তুতি কোর্স'
                className='bg-slate-100 border border-slate-200 focus:border-[#E61C24]/80 focus:ring-1 focus:ring-[#E61C24]/80 text-slate-800 rounded-lg p-3 text-base font-semibold outline-none w-full transition-colors'
                lang='bn'
              />
            </div>

            <div className='flex flex-col gap-2'>
              <div className='flex items-center justify-between'>
                <label className='text-base font-bold text-slate-600'>
                  Short Summary (Bangla)
                </label>
                <span className='text-sm font-semibold text-slate-450'>
                  {summaryBn.length}/160
                </span>
              </div>
              <textarea
                rows={2}
                maxLength={160}
                value={summaryBn}
                onChange={(e) => setSummaryBn(e.target.value)}
                placeholder='বাংলায় সংক্ষিপ্ত বর্ণনা…'
                className='bg-slate-100 border border-slate-200 focus:border-[#E61C24]/80 focus:ring-1 focus:ring-[#E61C24]/80 text-slate-800 rounded-lg p-3 text-base font-semibold outline-none w-full transition-colors resize-none'
                lang='bn'
              />
            </div>

            <RichTextEditor
              label='Detailed Description (Bangla)'
              rows={8}
              value={descriptionBn}
              onChange={setDescriptionBn}
              placeholder='বাংলায় বিস্তারিত কোর্স বর্ণনা…'
            />

            <div className='space-y-3 pt-2 border-t border-slate-100'>
              <div className='flex items-center justify-between'>
                <h3 className='text-base font-bold text-slate-700'>
                  What You Will Learn (Bangla)
                </h3>
                <button
                  type='button'
                  onClick={() =>
                    setWhatYouWillLearnBn([
                      ...whatYouWillLearnBn,
                      { outcome: '' },
                    ])
                  }
                  className='inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#E61C24]/15 hover:bg-[#E61C24]/25 text-[#E61C24] border border-[#E61C24]/20 rounded-lg text-base font-bold transition-colors cursor-pointer'
                >
                  <FiPlus className='h-4.5 w-4.5' /> Add
                </button>
              </div>
              {whatYouWillLearnBn.map((item, idx) => (
                <div key={idx} className='flex items-center gap-3'>
                  <input
                    type='text'
                    value={item.outcome}
                    onChange={(e) => {
                      const updated = [...whatYouWillLearnBn];
                      updated[idx] = { outcome: e.target.value };
                      setWhatYouWillLearnBn(updated);
                    }}
                    placeholder='বাংলা আউটকাম…'
                    className='bg-slate-100 border border-slate-200 rounded-lg p-3 text-base font-semibold outline-none flex-1'
                    lang='bn'
                  />
                  <button
                    type='button'
                    onClick={() =>
                      setWhatYouWillLearnBn(
                        whatYouWillLearnBn.filter((_, i) => i !== idx),
                      )
                    }
                    className='p-3 text-slate-400 hover:text-red-400 bg-slate-100 border border-slate-200 rounded-lg cursor-pointer'
                  >
                    <FiTrash2 className='h-5 w-5' />
                  </button>
                </div>
              ))}
            </div>

            <div className='space-y-3 pt-2 border-t border-slate-100'>
              <div className='flex items-center justify-between'>
                <h3 className='text-base font-bold text-slate-700'>
                  Requirements (Bangla)
                </h3>
                <button
                  type='button'
                  onClick={() =>
                    setRequirementsBn([...requirementsBn, { requirement: '' }])
                  }
                  className='inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#E61C24]/15 hover:bg-[#E61C24]/25 text-[#E61C24] border border-[#E61C24]/20 rounded-lg text-base font-bold transition-colors cursor-pointer'
                >
                  <FiPlus className='h-4.5 w-4.5' /> Add
                </button>
              </div>
              {requirementsBn.map((item, idx) => (
                <div key={idx} className='flex items-center gap-3'>
                  <input
                    type='text'
                    value={item.requirement}
                    onChange={(e) => {
                      const updated = [...requirementsBn];
                      updated[idx] = { requirement: e.target.value };
                      setRequirementsBn(updated);
                    }}
                    placeholder='বাংলা প্রয়োজনীয়তা…'
                    className='bg-slate-100 border border-slate-200 rounded-lg p-3 text-base font-semibold outline-none flex-1'
                    lang='bn'
                  />
                  <button
                    type='button'
                    onClick={() =>
                      setRequirementsBn(
                        requirementsBn.filter((_, i) => i !== idx),
                      )
                    }
                    className='p-3 text-slate-400 hover:text-red-400 bg-slate-100 border border-slate-200 rounded-lg cursor-pointer'
                  >
                    <FiTrash2 className='h-5 w-5' />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Outcomes list card */}
          <div className='bg-white border border-slate-200 rounded-lg p-6 space-y-4'>
            <div className='flex items-center justify-between border-b border-slate-100 pb-3'>
              <h2 className='text-xl font-bold text-slate-800 tracking-tight'>
                What You Will Learn
              </h2>
              <button
                type='button'
                onClick={handleAddOutcome}
                className='inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#E61C24]/15 hover:bg-[#E61C24]/25 text-[#E61C24] border border-[#E61C24]/20 rounded-lg text-base font-bold transition-colors cursor-pointer'
              >
                <FiPlus className='h-4.5 w-4.5' /> Add Outcome
              </button>
            </div>

            {whatYouWillLearn.length === 0 ? (
              <p className='text-base font-semibold text-slate-400 py-2'>
                No outcomes defined yet. Define what achievements students gain.
              </p>
            ) : (
              <div className='space-y-2.5'>
                {whatYouWillLearn.map((item, idx) => (
                  <div key={idx} className='flex items-center gap-3'>
                    <input
                      type='text'
                      required
                      value={item.outcome}
                      onChange={(e) => handleOutcomeChange(idx, e.target.value)}
                      placeholder={`e.g. Master React 19 hooks and async Server Actions`}
                      className='bg-slate-100 border border-slate-200 focus:border-[#E61C24]/80 focus:ring-1 focus:ring-[#E61C24]/80 text-slate-800 rounded-lg p-3 text-base font-semibold outline-none flex-1 transition-colors'
                    />
                    <button
                      type='button'
                      onClick={() => handleRemoveOutcome(idx)}
                      className='p-3 text-slate-400 hover:text-red-400 bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer'
                    >
                      <FiTrash2 className='h-5 w-5' />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Requirements list card */}
          <div className='bg-white border border-slate-200 rounded-lg p-6 space-y-4'>
            <div className='flex items-center justify-between border-b border-slate-100 pb-3'>
              <h2 className='text-xl font-bold text-slate-800 tracking-tight'>
                Syllabus Requirements
              </h2>
              <button
                type='button'
                onClick={handleAddRequirement}
                className='inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#E61C24]/15 hover:bg-[#E61C24]/25 text-[#E61C24] border border-[#E61C24]/20 rounded-lg text-base font-bold transition-colors cursor-pointer'
              >
                <FiPlus className='h-4.5 w-4.5' /> Add Requirement
              </button>
            </div>

            {requirements.length === 0 ? (
              <p className='text-base font-semibold text-slate-400 py-2'>
                No prerequisites defined yet. Specify baseline developer
                competencies.
              </p>
            ) : (
              <div className='space-y-2.5'>
                {requirements.map((item, idx) => (
                  <div key={idx} className='flex items-center gap-3'>
                    <input
                      type='text'
                      required
                      value={item.requirement}
                      onChange={(e) =>
                        handleRequirementChange(idx, e.target.value)
                      }
                      placeholder={`e.g. Fundamental knowledge of JavaScript (ES6)`}
                      className='bg-slate-100 border border-slate-200 focus:border-[#E61C24]/80 focus:ring-1 focus:ring-[#E61C24]/80 text-slate-800 rounded-lg p-3 text-base font-semibold outline-none flex-1 transition-colors'
                    />
                    <button
                      type='button'
                      onClick={() => handleRemoveRequirement(idx)}
                      className='p-3 text-slate-400 hover:text-red-400 bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer'
                    >
                      <FiTrash2 className='h-5 w-5' />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Course page FAQ source */}
          <div className='bg-white border border-slate-200 rounded-lg p-6 space-y-4'>
            <div className='border-b border-slate-100 pb-4 space-y-1'>
              <h2 className='text-xl font-bold text-slate-800 tracking-tight'>
                Course page FAQs
              </h2>
              <p className='text-base font-semibold text-slate-500'>
                Choose whether this course shows the site-wide FAQ list or its
                own Q&amp;As at the bottom of the public course page.
              </p>
            </div>

            <div className='flex flex-col gap-2'>
              <label className='text-base font-bold text-slate-600'>
                FAQ source
              </label>
              <select
                value={faqSource}
                onChange={(e) =>
                  setFaqSource(
                    e.target.value === 'course' ? 'course' : 'global',
                  )
                }
                className='bg-slate-100 border border-slate-200 text-slate-800 rounded-lg p-3 text-base font-semibold outline-none w-full cursor-pointer'
              >
                <option value='global'>Global site FAQs (default)</option>
                <option value='course'>Course-specific FAQs</option>
              </select>
            </div>

            {faqSource === 'course' && (
              <div className='space-y-4 pt-2'>
                <div className='flex items-center justify-between gap-3'>
                  <p className='text-base font-semibold text-slate-500'>
                    If you leave this empty, the FAQ block is hidden on the
                    course page.
                  </p>
                  <button
                    type='button'
                    onClick={handleAddCourseFaq}
                    className='inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#E61C24]/15 hover:bg-[#E61C24]/25 text-[#E61C24] border border-[#E61C24]/20 rounded-lg text-base font-bold transition-colors cursor-pointer shrink-0'
                  >
                    <FiPlus className='h-4.5 w-4.5' /> Add FAQ
                  </button>
                </div>
                {courseFaqs.length === 0 ? (
                  <p className='text-base font-semibold text-slate-400 py-2'>
                    No course FAQs yet.
                  </p>
                ) : (
                  <div className='space-y-4'>
                    {courseFaqs.map((item, idx) => (
                      <div
                        key={idx}
                        className='bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3'
                      >
                        <div className='flex items-start justify-between gap-3'>
                          <label className='text-base font-bold text-slate-600'>
                            Question {idx + 1}
                          </label>
                          <button
                            type='button'
                            onClick={() => handleRemoveCourseFaq(idx)}
                            className='p-2 text-slate-400 hover:text-red-400 bg-white border border-slate-200 rounded-lg cursor-pointer'
                          >
                            <FiTrash2 className='h-5 w-5' />
                          </button>
                        </div>
                        <input
                          type='text'
                          value={item.questionBn || ''}
                          onChange={(e) =>
                            handleCourseFaqChange(
                              idx,
                              'questionBn',
                              e.target.value,
                            )
                          }
                          placeholder='প্রশ্ন (বাংলা) — primary'
                          className='w-full bg-white border border-slate-200 rounded-lg p-3 text-base font-semibold outline-none focus:border-[#E61C24]/80'
                          lang='bn'
                        />
                        <textarea
                          value={item.answerBn || ''}
                          onChange={(e) =>
                            handleCourseFaqChange(
                              idx,
                              'answerBn',
                              e.target.value,
                            )
                          }
                          rows={2}
                          placeholder='উত্তর (বাংলা) — primary'
                          className='w-full bg-white border border-slate-200 rounded-lg p-3 text-base font-semibold outline-none focus:border-[#E61C24]/80 resize-y'
                          lang='bn'
                        />
                        <input
                          type='text'
                          value={item.question}
                          onChange={(e) =>
                            handleCourseFaqChange(
                              idx,
                              'question',
                              e.target.value,
                            )
                          }
                          placeholder='Question (English) — optional; falls back to Bangla'
                          className='w-full bg-white border border-slate-200 rounded-lg p-3 text-base font-semibold outline-none focus:border-[#E61C24]/80'
                        />
                        <textarea
                          value={item.answer}
                          onChange={(e) =>
                            handleCourseFaqChange(idx, 'answer', e.target.value)
                          }
                          rows={3}
                          placeholder='Answer (English) — optional; falls back to Bangla'
                          className='w-full bg-white border border-slate-200 rounded-lg p-3 text-base font-semibold outline-none focus:border-[#E61C24]/80 resize-y'
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Study Materials list card */}
          <div className='bg-white border border-slate-200 rounded-lg p-6 space-y-6'>
            <div className='flex items-center justify-between border-b border-slate-100 pb-4'>
              <div>
                <h2 className='text-xl font-bold text-slate-800 tracking-tight'>
                  Study Materials & eBooks
                </h2>
                <p className='text-sm font-semibold text-slate-500 mt-1'>
                  Upload eBooks/PDFs or add external learning links
                </p>
              </div>
              <button
                type='button'
                onClick={handleAddStudyMaterial}
                className='inline-flex items-center gap-1.5 px-4 py-2 bg-[#E61C24]/15 hover:bg-[#E61C24]/25 text-[#E61C24] border border-[#E61C24]/20 rounded-lg text-base font-bold transition-colors cursor-pointer'
              >
                <FiPlus className='h-5 w-5' /> Add Material
              </button>
            </div>

            {studyMaterials.length === 0 ? (
              <div className='text-center py-8 bg-slate-100 rounded-lg border border-dashed border-slate-200 p-6'>
                <p className='text-base font-semibold text-slate-500'>
                  No study materials added yet. Click &ldquo;Add Material&rdquo;
                  to get started.
                </p>
              </div>
            ) : (
              <div className='space-y-6'>
                {studyMaterials.map((item, idx) => (
                  <div
                    key={idx}
                    className='bg-slate-100 p-5 rounded-lg border border-slate-200/80 space-y-4 relative group'
                  >
                    <div className='flex justify-between items-center border-b border-slate-100 pb-2'>
                      <span className='text-base font-bold text-[#E61C24]'>
                        Material #{idx + 1}
                      </span>
                      <button
                        type='button'
                        onClick={() => handleRemoveStudyMaterial(idx)}
                        className='text-slate-400 hover:text-red-400 p-1.5 bg-slate-100/60 border border-slate-200 rounded-lg transition-colors cursor-pointer'
                        title='Remove material'
                      >
                        <FiTrash2 className='h-5 w-5' />
                      </button>
                    </div>

                    <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                      {/* Title */}
                      <div className='flex flex-col gap-2'>
                        <label className='text-base font-bold text-slate-600'>
                          Material Title *
                        </label>
                        <input
                          type='text'
                          required
                          value={item.title}
                          onChange={(e) =>
                            handleStudyMaterialChange(
                              idx,
                              'title',
                              e.target.value,
                            )
                          }
                          placeholder='e.g. JavaScript Cheat Sheet'
                          className='bg-white border border-slate-200 focus:border-[#E61C24]/80 focus:ring-1 focus:ring-[#E61C24]/80 text-slate-800 rounded-lg p-3 text-base font-semibold outline-none w-full transition-colors'
                        />
                      </div>

                      {/* Material Type */}
                      <div className='flex flex-col gap-2'>
                        <label className='text-base font-bold text-slate-600'>
                          Material Type *
                        </label>
                        <select
                          value={item.materialType}
                          onChange={(e) =>
                            handleStudyMaterialChange(
                              idx,
                              'materialType',
                              e.target.value,
                            )
                          }
                          className='bg-white border border-slate-200 text-slate-800 rounded-lg p-3 text-base font-semibold outline-none w-full transition-colors cursor-pointer'
                        >
                          <option value='pdf'>PDF Document</option>
                          <option value='epub'>eBook (ePub)</option>
                          <option value='link'>External Link / Website</option>
                          <option value='other'>Other Resource</option>
                        </select>
                      </div>
                    </div>

                    <label className='grid gap-2 text-base font-bold text-slate-600'>
                      Visible to
                      <select
                        value={item.batch ?? ''}
                        onChange={(event) => handleStudyMaterialChange(idx, 'batch', event.target.value)}
                        className='rounded-lg border border-slate-200 bg-white p-3 text-base text-slate-800'
                      >
                        <option value=''>All batches</option>
                        {item.batch && !batches.some(batch => batch._id === item.batch) && (
                          <option value={item.batch}>Assigned batch</option>
                        )}
                        {batches.map(batch => <option key={batch._id} value={batch._id}>{batch.name}</option>)}
                      </select>
                    </label>
                    {!savedCourseId && <p className='text-base text-slate-600'>Save the course and create a batch to assign materials to it.</p>}

                    {/* Cover Image Upload */}
                    <div className='flex flex-col gap-2'>
                      <label className='text-base font-bold text-slate-600'>
                        Material Cover Image{' '}
                        <span className='text-slate-400 font-semibold'>
                          (shown in student portal)
                        </span>
                      </label>
                      <div className='flex items-center gap-4'>
                        {/* Preview */}
                        <div className='h-20 w-32 rounded-lg border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0'>
                          {uploadingCoverStates[idx] ? (
                            <div className='h-5 w-5 border-2 border-[#E61C24] border-t-transparent rounded-full animate-spin' />
                          ) : item.coverImage ? (
                            <Image
                              src={item.coverImage}
                              alt='Cover'
                              className='w-full h-full object-cover'
                              width={100}
                              height={100}
                            />
                          ) : (
                            <div className='flex flex-col items-center gap-1 text-slate-400'>
                              <FiImage className='h-6 w-6' />
                              <span className='text-xs font-semibold'>
                                No cover
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Upload / Library / Remove buttons */}
                        <div className='flex flex-col gap-2'>
                          <div className='flex items-center gap-2'>
                            <label
                              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E61C24]/10 hover:bg-[#E61C24]/20 border border-[#E61C24]/20 text-[#E61C24] font-bold text-sm cursor-pointer transition-all ${uploadingCoverStates[idx] ? 'opacity-50 pointer-events-none' : ''}`}
                            >
                              <input
                                type='file'
                                accept='image/*'
                                onChange={(e) =>
                                  handleStudyMaterialCoverUpload(idx, e)
                                }
                                className='hidden'
                              />
                              <FiUploadCloud className='h-4 w-4' />
                              {uploadingCoverStates[idx]
                                ? 'Uploading...'
                                : 'Upload New'}
                            </label>
                            <button
                              type='button'
                              onClick={() => setShowMediaPickerForMaterial(idx)}
                              className='inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 font-bold text-sm cursor-pointer transition-all'
                            >
                              <FiImage className='h-4 w-4' />
                              Choose from Library
                            </button>
                          </div>
                          {item.coverImage && (
                            <button
                              type='button'
                              onClick={() => {
                                const updated = [...studyMaterials];
                                updated[idx] = {
                                  ...updated[idx],
                                  coverImage: '',
                                };
                                setStudyMaterials(updated);
                              }}
                              className='inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-500 font-bold text-sm cursor-pointer transition-all'
                            >
                              <FiTrash2 className='h-4 w-4' /> Remove
                            </button>
                          )}
                          <p className='text-xs font-semibold text-slate-400'>
                            JPG, PNG, WEBP — 4:3 ratio recommended
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* URL & Upload */}
                    <div className='flex flex-col gap-2'>
                      <label className='text-base font-bold text-slate-600'>
                        Resource URL / Upload *
                      </label>
                      <div className='flex flex-col sm:flex-row gap-3'>
                        <input
                          type='text'
                          required
                          value={item.url}
                          onChange={(e) =>
                            handleStudyMaterialChange(
                              idx,
                              'url',
                              e.target.value,
                            )
                          }
                          placeholder='https://example.com/material or upload below'
                          className='bg-white border border-slate-200 focus:border-[#E61C24]/80 focus:ring-1 focus:ring-[#E61C24]/80 text-slate-800 rounded-lg p-3 text-base font-semibold outline-none flex-1 transition-colors'
                        />
                        <div className='relative shrink-0'>
                          <input
                            type='file'
                            accept='.pdf,.epub,.mobi,.zip,.doc,.docx'
                            onChange={(e) => handleStudyMaterialUpload(idx, e)}
                            className='absolute inset-0 w-full h-full opacity-0 cursor-pointer'
                            id={`file-upload-${idx}`}
                          />
                          <button
                            type='button'
                            className='px-4 py-3 bg-slate-100 hover:bg-zinc-700 border border-zinc-750 text-slate-700 hover:text-slate-800 rounded-lg text-base font-bold transition-colors w-full cursor-pointer flex items-center gap-2 justify-center'
                          >
                            <FiUploadCloud className='h-5 w-5' />
                            <span>Upload File</span>
                          </button>
                        </div>
                      </div>
                      {uploadingStates[idx] && (
                        <p className='text-sm font-semibold text-[#FF4D55] animate-pulse flex items-center gap-2'>
                          <span className='h-4 w-4 border-2 border-[#E61C24] border-t-transparent rounded-full animate-spin inline-block' />
                          Uploading secure document to server...
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Course Modules card */}
          <div className='bg-white border border-slate-200 rounded-lg p-6 space-y-4'>
            <h2 className='text-xl font-bold text-slate-800 tracking-tight border-b border-slate-100 pb-3'>
              Course Modules
            </h2>
            <div className='flex gap-3'>
              <input
                type='text'
                value={newModuleName}
                onChange={(e) => setNewModuleName(e.target.value)}
                placeholder='e.g. Module 1: Introduction to React'
                className='bg-slate-100 border border-slate-200 focus:border-[#E61C24]/80 focus:ring-1 focus:ring-[#E61C24]/80 text-slate-800 rounded-lg p-3 text-base font-semibold outline-none flex-1 transition-colors'
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddModule();
                  }
                }}
              />
              <button
                type='button'
                onClick={handleAddModule}
                className='px-5 py-3 bg-[#E61C24] hover:bg-[#CC181F] text-white rounded-lg text-base font-bold transition-all shadow-md shadow-[#E61C24]/20 cursor-pointer border-none'
              >
                Add Module
              </button>
            </div>
            <p className='text-base font-semibold text-slate-500'>
              Add the curriculum modules, then add lessons inside each module.
              Save the course after adding or renaming modules.
            </p>

            {modules.length === 0 ? (
              <p className='text-base font-semibold text-slate-400 py-2'>
                No modules defined yet. Course lessons will default to
                &ldquo;General Module&rdquo; if no modules are created.
              </p>
            ) : (
              <div className='space-y-2.5 pt-2'>
                {modules.map((modName, idx) => (
                  <div
                    key={idx}
                    className='rounded-lg border border-slate-200 bg-slate-100 transition-colors'
                  >
                  <div className='flex items-center justify-between px-4 py-3'>
                    {editingModuleIndex === idx ? (
                      <div className='flex items-center gap-2 w-full'>
                        <input
                          type='text'
                          value={editingModuleName}
                          onChange={(e) => setEditingModuleName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSaveEditedModule();
                            } else if (e.key === 'Escape') {
                              setEditingModuleIndex(null);
                            }
                          }}
                          autoFocus
                          className='bg-white border border-slate-200 focus:border-[#E61C24]/80 focus:ring-1 focus:ring-[#E61C24]/80 text-slate-800 rounded-lg p-2 text-base font-semibold outline-none flex-1 transition-colors'
                        />
                        <button
                          type='button'
                          onClick={handleSaveEditedModule}
                          className='p-2 text-emerald-500 hover:text-white hover:bg-emerald-500 bg-emerald-500/10 border border-emerald-500/20 rounded-lg transition-colors cursor-pointer'
                          title='Save module'
                        >
                          <FiCheck className='h-5 w-5' />
                        </button>
                        <button
                          type='button'
                          onClick={() => setEditingModuleIndex(null)}
                          className='p-2 text-slate-400 hover:text-white hover:bg-slate-400 bg-slate-100/60 border border-slate-200 rounded-lg transition-colors cursor-pointer'
                          title='Cancel'
                        >
                          <FiX className='h-5 w-5' />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className='flex items-center gap-3 min-w-0'>
                          <span className='flex items-center justify-center h-6 w-6 shrink-0 rounded bg-[#E61C24]/10 text-[#E61C24] text-xs font-bold select-none'>
                            {idx + 1}
                          </span>
                          <span className='text-slate-800 font-bold text-base truncate'>
                            {modName}
                          </span>
                        </div>
                        <div className='flex gap-1.5 shrink-0'>
                          <button
                            type='button'
                            onClick={() => handleMoveModule(idx, 'up')}
                            disabled={idx === 0}
                            className='p-2 text-slate-400 hover:text-slate-700 bg-slate-100/60 border border-slate-200 rounded-lg transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed'
                            title='Move up'
                          >
                            <FiArrowUp className='h-4 w-4' />
                          </button>
                          <button
                            type='button'
                            onClick={() => handleMoveModule(idx, 'down')}
                            disabled={idx === modules.length - 1}
                            className='p-2 text-slate-400 hover:text-slate-700 bg-slate-100/60 border border-slate-200 rounded-lg transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed'
                            title='Move down'
                          >
                            <FiArrowDown className='h-4 w-4' />
                          </button>
                          <button
                            type='button'
                            onClick={() => handleEditModule(idx)}
                            className='p-2 text-slate-400 hover:text-blue-500 bg-slate-100/60 border border-slate-200 rounded-lg transition-colors cursor-pointer'
                            title='Edit module'
                          >
                            <FiEdit2 className='h-4 w-4' />
                          </button>
                          <button
                            type='button'
                            onClick={() => handleRemoveModule(idx)}
                            className='p-2 text-slate-400 hover:text-red-400 bg-slate-100/60 border border-slate-200 rounded-lg transition-colors cursor-pointer'
                            title='Remove module'
                          >
                            <FiTrash2 className='h-4 w-4' />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                  {renderModuleLessons(modName)}
                  </div>
                ))}
              </div>
            )}
            {savedCourseId && !lessonsLoading && modules.length > 0 && lessonsOutsideModules.length > 0 && (
              <div className='space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-4'>
                <p className='text-base font-bold text-amber-900'>Lessons not in any module above</p>
                <p className='text-base text-amber-900'>
                  These appear under &ldquo;General Module&rdquo; (or an old module name) on the course page.
                  Open a lesson and choose its Target Module to move it.
                </p>
                <ul className='space-y-2'>{lessonsOutsideModules.map(renderLessonRow)}</ul>
              </div>
            )}
          </div>

          {/* ── Course Curriculum (one-time courses only) ────────────────────── */}
          {!isRecurringBilling && (
            <div className='bg-white border border-slate-200 rounded-lg p-6 space-y-4'>
              <div className='flex items-center justify-between border-b border-slate-100 pb-3'>
                <h2 className='text-xl font-bold text-slate-800 tracking-tight'>
                  Course Curriculum
                </h2>
                <button
                  type='button'
                  onClick={() => void handleAddLessonClick()}
                  disabled={isSubmitting}
                  className='inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#E61C24]/15 hover:bg-[#E61C24]/25 text-[#E61C24] border border-[#E61C24]/20 rounded-lg text-base font-bold transition-colors cursor-pointer disabled:opacity-50'
                >
                  <FiPlus className='h-4 w-4' /> Add Lesson
                </button>
              </div>

              {!savedCourseId ? (
                <div className='flex flex-col items-center justify-center py-10 gap-3 text-center'>
                  <FiVideo className='h-10 w-10 text-zinc-700' />
                  <p className='text-base font-semibold text-slate-400'>
                    Add a title and modules above, then click &ldquo;Add
                    Lesson&quot; — the course will be saved as a draft
                    automatically.
                  </p>
                </div>
              ) : lessonsLoading ? (
                <div className='flex items-center justify-center py-8'>
                  <div className='h-6 w-6 border-2 border-[#E61C24] border-t-transparent rounded-full animate-spin' />
                </div>
              ) : lessons.length === 0 ? (
                <div className='flex flex-col items-center justify-center py-10 gap-3 text-center'>
                  <FiVideo className='h-10 w-10 text-zinc-700' />
                  <p className='text-base font-semibold text-slate-400'>
                    No lessons yet. Add your first lesson to build the
                    curriculum.
                  </p>
                  <button
                    type='button'
                    onClick={() => void handleAddLessonClick()}
                    disabled={isSubmitting}
                    className='inline-flex items-center gap-2 px-4 py-2.5 bg-[#E61C24] hover:bg-[#CC181F] text-white rounded-lg font-bold text-base transition-all cursor-pointer disabled:opacity-50'
                  >
                    <FiPlus className='h-4 w-4' /> Add First Lesson
                  </button>
                </div>
              ) : (
                <div className='space-y-2'>
                  {lessons.map((lesson) => (
                    <div
                      key={lesson.id}
                      className='flex items-center gap-3 bg-white border border-slate-200 rounded-lg px-4 py-3 hover:border-slate-300 transition-colors'
                    >
                      <div className='flex h-7 w-7 shrink-0 items-center justify-center rounded bg-slate-100 text-slate-500 font-bold text-sm'>
                        {lesson.order}
                      </div>
                      <div className='flex-1 min-w-0'>
                        <p className='text-slate-800 font-bold text-base truncate'>
                          {lesson.title}
                        </p>
                        <p className='text-slate-400 text-sm font-semibold'>
                          {lesson.duration} min
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded text-sm font-bold ${
                          lesson.lessonType === 'live'
                            ? 'bg-rose-500/15 text-rose-400'
                            : lesson.lessonType === 'quiz'
                              ? 'bg-amber-500/15 text-amber-400'
                              : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {lesson.lessonType === 'live' ? (
                          <FiRadio className='h-3 w-3' />
                        ) : lesson.lessonType === 'quiz' ? (
                          <FiHelpCircle className='h-3 w-3' />
                        ) : (
                          <FiVideo className='h-3 w-3' />
                        )}
                        {lesson.lessonType === 'live'
                          ? 'Live'
                          : lesson.lessonType === 'quiz'
                            ? 'Quiz'
                            : 'Video'}
                      </span>
                      <Link
                        href={`/admin/lessons/${lesson.id}/edit`}
                        className='p-2 rounded-lg bg-slate-100 hover:bg-zinc-700 text-slate-500 hover:text-white transition-all'
                        title='Edit lesson'
                      >
                        <FiEdit2 className='h-4 w-4' />
                      </Link>
                    </div>
                  ))}
                  <p className='text-sm font-semibold text-slate-400 text-right pt-1'>
                    {lessons.length} lesson{lessons.length !== 1 ? 's' : ''} —{' '}
                    {lessons.reduce((a, l) => a + l.duration, 0)} min total
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ── Batches (Intake Groups) ────────────────────── */}
          {/* One-time courses don't use batches; only recurring (monthly etc.) courses do. */}
          {isRecurringBilling ? (
          <div className='bg-white border border-slate-200 rounded-lg p-6 space-y-4'>
            <div className='flex items-center justify-between border-b border-slate-100 pb-3'>
              <div>
                <h2 className='text-xl font-bold text-slate-800 tracking-tight'>
                  Batches
                </h2>
                <p className='text-sm font-semibold text-slate-400 mt-1'>
                  Set a class schedule and open an enrollment window for each batch.
                </p>
              </div>
              {savedCourseId && (
                <button
                  type='button'
                  onClick={() => setShowAddBatchForm((v) => !v)}
                  className='inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#E61C24]/15 hover:bg-[#E61C24]/25 text-[#E61C24] border border-[#E61C24]/20 rounded-lg text-base font-bold transition-colors cursor-pointer'
                >
                  <FiPlus className='h-4 w-4' /> Add Batch
                </button>
              )}
            </div>

            {!savedCourseId ? (
              <div className='flex flex-col items-center justify-center py-10 gap-3 text-center'>
                <FiUsers className='h-10 w-10 text-zinc-700' />
                <p className='text-base font-semibold text-slate-400'>
                  Save the course first (or click &ldquo;Add Lesson&rdquo;
                  above) to start creating batches.
                </p>
              </div>
            ) : (
              <>
                {/* Add Batch inline form */}
                {showAddBatchForm && (
                  <div className='bg-slate-50 border border-slate-200 rounded-lg p-5 space-y-4'>
                    <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                      <div className='flex flex-col gap-1.5'>
                        <label className='text-base font-bold text-slate-600'>
                          Batch Name *
                        </label>
                        <input
                          type='text'
                          value={newBatchName}
                          onChange={(e) => setNewBatchName(e.target.value)}
                          placeholder='e.g. Batch 1 / Jan Intake 2026'
                          className='bg-white border border-slate-200 focus:border-[#E61C24]/80 rounded-lg p-3 text-base font-semibold outline-none w-full'
                        />
                      </div>
                      <div className='flex min-w-0 flex-col gap-1.5'>
                        <label className='text-base font-bold text-slate-600'>
                          Instructors *
                        </label>
                        <InstructorMultiSelect
                          value={newBatchInstructors}
                          onChange={setNewBatchInstructors}
                          options={instructorsOptions}
                          user={user}
                          disabled={user.role === 'instructor'}
                        />
                      </div>
                      <label className='grid gap-1 font-semibold'>
                        Class days and time
                        <input className='rounded-lg border border-slate-200 p-2' placeholder='Sat and Mon, 7:00 PM Dhaka time'
                          value={newBatchSchedule} onChange={event => setNewBatchSchedule(event.target.value)} />
                      </label>
                      <div className='grid gap-1 font-semibold'>
                        First class (Dhaka time)
                        <AdminDateTimeField value={newBatchFirstClass} onChange={setNewBatchFirstClass} allowClear />
                      </div>
                      <div className='grid gap-1 font-semibold'>
                        Orientation (Dhaka time)
                        <AdminDateTimeField value={newBatchOrientation} onChange={setNewBatchOrientation} allowClear />
                      </div>
                      <div className='flex flex-col gap-1.5'>
                        <label className='text-base font-bold text-slate-600'>
                          Start Date *
                        </label>
                        <AdminDateField
                          value={newBatchStart}
                          onChange={setNewBatchStart}
                          required
                        />
                      </div>
                      <div className='flex flex-col gap-1.5'>
                        <label className='text-base font-bold text-slate-600'>
                          End Date *
                        </label>
                        <AdminDateField
                          value={newBatchEnd}
                          onChange={setNewBatchEnd}
                          required
                        />
                      </div>
                      <div className='flex flex-col gap-1.5'>
                        <label className='text-base font-bold text-slate-600'>
                          Join opens *
                        </label>
                        <AdminDateField
                          value={newBatchJoinOpens}
                          onChange={setNewBatchJoinOpens}
                          required
                        />
                      </div>
                      <div className='flex flex-col gap-1.5'>
                        <label className='text-base font-bold text-slate-600'>
                          Join closes *
                        </label>
                        <AdminDateField
                          value={newBatchJoinCloses}
                          onChange={setNewBatchJoinCloses}
                          required
                        />
                        <p className='text-base font-medium text-slate-400'>
                          Students can enroll from the open date through the end
                          of the close date (Bangladesh time).
                        </p>
                      </div>
                      <div className='flex flex-col gap-1.5'>
                        <label className='text-base font-bold text-slate-600'>
                          Max Students (0 = unlimited)
                        </label>
                        <input
                          type='number'
                          min={0}
                          value={newBatchMax}
                          onChange={(e) =>
                            setNewBatchMax(
                              e.target.value === ''
                                ? ''
                                : Number(e.target.value),
                            )
                          }
                          placeholder='0'
                          className='bg-white border border-slate-200 rounded-lg p-3 text-base font-semibold outline-none w-full'
                        />
                      </div>
                    </div>
                    <div className='flex justify-end gap-3'>
                      <button
                        type='button'
                        onClick={() => setShowAddBatchForm(false)}
                        className='px-4 py-2.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 rounded-lg text-base font-bold transition-colors cursor-pointer'
                      >
                        Cancel
                      </button>
                      <button
                        type='button'
                        onClick={handleAddBatch}
                        className='px-5 py-2.5 bg-[#E61C24] hover:bg-[#CC181F] text-white rounded-lg text-base font-bold transition-all cursor-pointer'
                      >
                        Create Batch
                      </button>
                    </div>
                  </div>
                )}

                {/* Batches list */}
                {batchesLoading ? (
                  <div className='flex items-center justify-center py-8'>
                    <div className='h-6 w-6 border-2 border-[#E61C24] border-t-transparent rounded-full animate-spin' />
                  </div>
                ) : batches.length === 0 ? (
                  <p className='text-base font-semibold text-slate-400 py-2'>
                    No batches yet. Click &ldquo;Add Batch&rdquo; to create your
                    first intake group.
                  </p>
                ) : (
                  <div className='space-y-2.5'>
                    {batches.map((batch) => {
                      const isSelected = selectedBatchId === batch._id;
                      return (
                        <div
                          key={batch._id}
                          className={`border rounded-lg transition-colors ${isSelected ? 'border-[#E61C24]/40 bg-[#E61C24]/5' : 'border-slate-200 bg-slate-50'}`}
                        >
                          <div className='flex flex-wrap items-center gap-3 p-4'>
                            <div className='min-w-0 flex-1'>
                              <p className='text-base font-bold text-slate-800'>
                                {batch.name}
                              </p>
                              <div className='flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold text-slate-500 mt-1'>
                                <span className='flex items-center gap-1.5'>
                                  <FiUser className='h-3.5 w-3.5' />
                                  {(() => {
                                    const names = [batch.instructor, ...(batch.instructors || [])]
                                      .filter((person): person is { _id: string; name: string } => Boolean(person))
                                      .filter((person, index, all) => all.findIndex((other) => other._id === person._id) === index)
                                      .map((person) => person.name);
                                    return names.length ? names.join(', ') : 'Unassigned';
                                  })()}
                                </span>
                                <span className='flex items-center gap-1.5'>
                                  <FiCalendar className='h-3.5 w-3.5' />
                                  {formatBdDate(batch.startDate)} -{' '}
                                  {formatBdDate(batch.endDate)}
                                </span>
                                {batch.joinOpensAt && batch.joinClosesAt && (
                                  <span className='flex items-center gap-1.5'>
                                    Join: {formatBdDate(batch.joinOpensAt)} →{' '}
                                    {formatBdDate(batch.joinClosesAt)}
                                  </span>
                                )}
                              </div>
                            </div>

                            <span
                              className={`inline-block px-3 py-1 rounded-lg text-xs font-bold uppercase tracking-wider ${
                                batch.isOpenForEnrollment
                                  ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-600'
                                  : batch.status === 'completed'
                                    ? 'bg-slate-200 border border-slate-300 text-slate-500'
                                    : 'bg-amber-500/10 border border-amber-500/20 text-amber-600'
                              }`}
                            >
                              {batch.isOpenForEnrollment
                                ? 'Open for join'
                                : batch.status}
                            </span>

                            <span
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-bold ${
                                batch.isAcceptingStudents
                                  ? 'bg-slate-100 text-slate-600'
                                  : 'bg-rose-500/10 text-rose-600 border border-rose-500/20'
                              }`}
                            >
                              <FiUsers className='h-4 w-4' />
                              {batch.students.length}
                              {batch.maxStudents > 0
                                ? `/${batch.maxStudents}`
                                : ''}
                              {!batch.isAcceptingStudents && ' (Full)'}
                            </span>

                            <button
                              type='button'
                              onClick={() => {
                                setSelectedBatchId(
                                  isSelected ? null : batch._id,
                                );
                                setStudentSearchQuery('');
                              }}
                              className='px-3.5 py-2 rounded-lg border border-slate-200 hover:border-slate-300 bg-white text-slate-600 hover:text-slate-800 text-sm font-bold transition-colors cursor-pointer'
                            >
                              {isSelected ? 'Close' : 'Manage'}
                            </button>
                            <button
                              type='button'
                              onClick={() => handleDeleteBatch(batch._id)}
                              className='p-2 rounded-lg border border-red-500/15 hover:border-red-500 bg-white text-red-500 hover:bg-red-50 transition-colors cursor-pointer'
                              title='Delete batch'
                            >
                              <FiTrash2 className='h-4 w-4' />
                            </button>
                          </div>

                          {/* Inline manage panel */}
                          {isSelected && (
                            <div className='border-t border-slate-200 p-5 space-y-5'>
                              {batchActionMsg && (
                                <div className='p-3 rounded-lg bg-[#E61C24]/10 border border-[#E61C24]/20 text-[#E61C24] font-semibold text-sm'>
                                  {batchActionMsg}
                                </div>
                              )}

                              <BatchDetailsEditor
                                key={[batch._id, batch.name, batch.instructor?._id, ...(batch.instructors || []).map((person) => person._id), batch.startDate, batch.endDate, batch.joinOpensAt, batch.joinClosesAt, batch.classSchedule, batch.firstClassAt, batch.orientationDate, batch.maxStudents, batch.status].join('|')}
                                batch={batch}
                                instructors={instructorsOptions}
                                user={user}
                                onSaved={fetchBatches}
                              />

                              <div className='space-y-3'>
                                <div className='flex items-center justify-between gap-3'>
                                  <h4 className='text-base font-bold text-slate-800'>
                                    Course Curriculum
                                  </h4>
                                  <button
                                    type='button'
                                    onClick={() =>
                                      void handleAddLessonClick(batch._id)
                                    }
                                    disabled={isSubmitting}
                                    className='inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#E61C24]/15 hover:bg-[#E61C24]/25 text-[#E61C24] border border-[#E61C24]/20 rounded-lg text-base font-bold transition-colors cursor-pointer disabled:opacity-50'
                                  >
                                    <FiPlus className='h-4 w-4' /> Add Lesson
                                  </button>
                                </div>
                                <p className='text-base font-medium text-slate-500'>
                                  Live classes and recordings added here are
                                  only visible to students in {batch.name}.
                                </p>
                                {(() => {
                                  // Same order students follow: Course Modules
                                  // list, then position within each module.
                                  const batchLessons = sortByCurriculum(
                                    lessons.flatMap((lesson) => {
                                      const settings =
                                        lesson.batchSettings.find(
                                          (item) => item.batch === batch._id,
                                        );
                                      if (settings)
                                        return [{ ...lesson, ...settings }];
                                      return lesson.batchId === batch._id
                                        ? [lesson]
                                        : [];
                                    }),
                                    modules,
                                  );
                                  if (lessonsLoading) {
                                    return (
                                      <p className='text-base font-semibold text-slate-400 text-center py-6'>
                                        Loading lessons…
                                      </p>
                                    );
                                  }
                                  if (batchLessons.length === 0) {
                                    return (
                                      <p className='text-base font-semibold text-slate-400 text-center py-6 border border-slate-200 rounded-lg bg-white'>
                                        No lessons for this batch yet.
                                      </p>
                                    );
                                  }
                                  return (
                                    <div className='space-y-2'>
                                      {batchLessons.map((lesson) => (
                                        <div
                                          key={lesson.id}
                                          className='flex items-center gap-3 bg-white border border-slate-200 rounded-lg px-4 py-3'
                                        >
                                          <div className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 font-bold text-base'>
                                            {lesson.moduleOrder ?? lesson.order}
                                          </div>
                                          <div className='flex-1 min-w-0'>
                                            <p className='text-slate-800 font-bold text-base truncate'>
                                              {lesson.title}
                                            </p>
                                            <p className='text-slate-500 text-base font-semibold'>
                                              {lessonModuleName(lesson)} · {lesson.duration} min
                                            </p>
                                          </div>
                                          <span className='inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-base font-bold capitalize'>
                                            {lesson.lessonType === 'live' ? (
                                              <FiRadio className='h-4 w-4' />
                                            ) : (
                                              <FiVideo className='h-4 w-4' />
                                            )}
                                            {lesson.lessonType === 'recorded'
                                              ? 'Video'
                                              : lesson.lessonType}
                                          </span>
                                          <Link
                                            href={`/admin/lessons/${lesson.id}/edit?batchId=${batch._id}`}
                                            className='p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors'
                                            title='Edit lesson'
                                          >
                                            <FiEdit2 className='h-4 w-4' />
                                          </Link>
                                        </div>
                                      ))}
                                    </div>
                                  );
                                })()}
                                {lessons.some(
                                  (lesson) =>
                                    lesson.batchId !== batch._id &&
                                    !lesson.batchSettings.some(
                                      (item) => item.batch === batch._id,
                                    ),
                                ) && (
                                  <div className='space-y-2 pt-2'>
                                    <p className='text-base font-bold text-slate-700'>
                                      Available course lessons
                                    </p>
                                    {lessons
                                      .filter(
                                        (lesson) =>
                                          lesson.batchId !== batch._id &&
                                          !lesson.batchSettings.some(
                                            (item) => item.batch === batch._id,
                                          ),
                                      )
                                      .map((lesson) => (
                                        <div
                                          key={lesson.id}
                                          className='flex items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg px-4 py-3'
                                        >
                                          <p className='text-base font-bold text-slate-800 truncate'>
                                            {lesson.title}
                                          </p>
                                          <Link
                                            href={`/admin/lessons/${lesson.id}/edit?batchId=${batch._id}`}
                                            className='shrink-0 px-3 py-2 rounded-lg border border-slate-200 text-base font-bold text-slate-700 hover:border-[#E61C24]/40 hover:text-[#E61C24]'
                                          >
                                            Configure for batch
                                          </Link>
                                        </div>
                                      ))}
                                  </div>
                                )}
                              </div>

                              <div className='grid grid-cols-1 lg:grid-cols-2 gap-6 items-start'>
                                {/* Current students */}
                                <div className='space-y-3'>
                                  <h4 className='text-sm font-bold text-slate-600 flex items-center gap-2'>
                                    <FiCheckCircle className='text-emerald-500 h-4 w-4' />
                                    Students in this batch (
                                    {batch.students.length})
                                  </h4>
                                  <div className='border border-slate-200 rounded-lg bg-white p-3 max-h-65 overflow-y-auto space-y-2'>
                                    {batch.students.length === 0 ? (
                                      <p className='text-sm font-semibold text-slate-400 text-center py-6'>
                                        No students added yet.
                                      </p>
                                    ) : (
                                      batch.students.map((s) => (
                                        <div
                                          key={s._id}
                                          className='p-3 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between gap-3'
                                        >
                                          <div className='min-w-0'>
                                            <p className='text-sm font-bold text-slate-800 truncate'>
                                              {s.name}
                                            </p>
                                            <p className='text-xs text-slate-400 truncate'>
                                              {s.email}
                                            </p>
                                          </div>
                                          <button
                                            type='button'
                                            onClick={() =>
                                              handleRemoveStudentFromBatch(
                                                batch,
                                                s._id,
                                              )
                                            }
                                            className='px-3 py-1.5 rounded-lg border border-red-500/15 hover:border-red-500 bg-white text-red-500 hover:bg-red-50 text-sm font-bold transition-all cursor-pointer shrink-0'
                                          >
                                            Remove
                                          </button>
                                        </div>
                                      ))
                                    )}
                                  </div>
                                </div>

                                {/* Add students */}
                                <div className='space-y-3'>
                                  <h4 className='text-sm font-bold text-slate-600 flex items-center gap-2'>
                                    <FiPlus className='text-[#E61C24] h-4 w-4' />
                                    Add enrolled students
                                  </h4>
                                  <div className='relative'>
                                    <FiSearch className='absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400' />
                                    <input
                                      type='text'
                                      value={studentSearchQuery}
                                      onChange={(e) =>
                                        setStudentSearchQuery(e.target.value)
                                      }
                                      placeholder='Search enrolled students...'
                                      className='w-full bg-white border border-slate-200 rounded-lg pl-9 pr-3 py-2.5 text-sm font-semibold outline-none'
                                    />
                                  </div>
                                  <div className='border border-slate-200 rounded-lg bg-white p-3 max-h-55 overflow-y-auto space-y-2'>
                                    {availableStudentsForSelectedBatch.length ===
                                    0 ? (
                                      <p className='text-sm font-semibold text-slate-400 text-center py-6'>
                                        No matching enrolled students.
                                      </p>
                                    ) : (
                                      availableStudentsForSelectedBatch.map(
                                        (s) => (
                                          <div
                                            key={s._id}
                                            className='p-3 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between gap-3'
                                          >
                                            <div className='min-w-0'>
                                              <p className='text-sm font-bold text-slate-800 truncate'>
                                                {s.name}
                                              </p>
                                              <p className='text-xs text-slate-400 truncate'>
                                                {s.email}
                                              </p>
                                            </div>
                                            <button
                                              type='button'
                                              onClick={() =>
                                                handleAddStudentToBatch(
                                                  batch,
                                                  s,
                                                )
                                              }
                                              disabled={
                                                !batch.isAcceptingStudents
                                              }
                                              className='px-3 py-1.5 rounded-lg bg-[#E61C24] hover:bg-[#CC181F] text-white text-sm font-bold transition-colors cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed'
                                            >
                                              Add
                                            </button>
                                          </div>
                                        ),
                                      )
                                    )}
                                  </div>
                                  {!batch.isAcceptingStudents && (
                                    <p className='text-base font-semibold text-rose-500'>
                                      This batch is full. Raise the max students
                                      limit to allow more joins.
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
          ) : (
            <div className='bg-white border border-slate-200 rounded-lg p-6 space-y-2'>
              <h2 className='text-xl font-bold text-slate-800 tracking-tight'>Batches</h2>
              <p className='text-base font-semibold text-slate-500'>
                Batches are only used for monthly, 2-month and 3-month courses. This course is a
                one-time purchase, so students can enroll any time without choosing a batch.
              </p>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN (MEDIA, STATUS, PRICING, SYSTEM INSTRUCTORS) */}
        <div className='lg:col-span-4 space-y-6'>
          {/* Thumbnail media box */}
          <div className='bg-white border border-slate-200 rounded-lg p-6 space-y-4'>
            <h3 className='text-xl font-bold text-slate-800 tracking-tight border-b border-slate-100 pb-2.5'>
              Course Thumbnail Cover
            </h3>

            {thumbnailUrl ? (
              <div className='space-y-3'>
                <div className='relative aspect-4/3 rounded-lg overflow-hidden border border-slate-200 bg-slate-100'>
                  <Image
                    src={thumbnailUrl}
                    alt={thumbnailAlt}
                    className='w-full h-full object-cover'
                    width={100}
                    height={100}
                  />
                  <button
                    type='button'
                    onClick={() => {
                      setThumbnailId('');
                      setThumbnailUrl('');
                      setThumbnailAlt('');
                    }}
                    className='absolute top-2 right-2 p-1.5 rounded bg-black/70 hover:bg-rose-500 border border-slate-200 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer'
                    title='Remove cover'
                  >
                    <FiX className='h-4.5 w-4.5' />
                  </button>
                </div>
                <p className='text-xs font-semibold text-slate-400'>
                  <span className='font-bold text-slate-500'>Alt:</span> &ldquo;
                  {thumbnailAlt}&rdquo;
                </p>
                {/* Change buttons */}
                <div className='grid grid-cols-2 gap-2'>
                  <button
                    type='button'
                    onClick={() => thumbnailFileRef.current?.click()}
                    disabled={uploadingImage}
                    className='flex items-center justify-center gap-2 py-2 rounded-lg bg-slate-100/50 hover:bg-slate-100 border border-slate-300 text-slate-600 font-bold text-sm cursor-pointer transition-all disabled:opacity-50'
                  >
                    <FiUploadCloud className='h-4 w-4' /> Upload New
                  </button>
                  <button
                    type='button'
                    onClick={() => setShowMediaPicker(true)}
                    className='flex items-center justify-center gap-2 py-2 rounded-lg bg-[#E61C24]/15 hover:bg-[#E61C24]/25 border border-[#E61C24]/20 text-[#E61C24] font-bold text-sm cursor-pointer transition-all'
                  >
                    <FiImage className='h-4 w-4' /> From Library
                  </button>
                </div>
              </div>
            ) : (
              <div className='space-y-3'>
                {uploadingImage ? (
                  <div className='flex flex-col items-center justify-center border-2 border-dashed border-[#E61C24]/40 rounded-lg p-8 gap-3 bg-[#E61C24]/5'>
                    <div className='h-8 w-8 border-2 border-[#E61C24] border-t-transparent rounded-full animate-spin' />
                    <p className='text-base font-semibold text-slate-500'>
                      Processing with Sharp...
                    </p>
                  </div>
                ) : (
                  <>
                    <button
                      type='button'
                      onClick={() => thumbnailFileRef.current?.click()}
                      disabled={uploadingImage}
                      className='w-full flex flex-col items-center justify-center border-2 border-dashed border-slate-200 hover:border-[#E61C24]/60 rounded-lg p-6 text-center cursor-pointer transition-colors group disabled:opacity-50'
                    >
                      <FiUploadCloud className='h-9 w-9 text-slate-400 group-hover:text-[#E61C24] transition-colors mb-2' />
                      <p className='text-base font-bold text-slate-800'>
                        Upload New File
                      </p>
                      <p className='text-sm font-semibold text-slate-400'>
                        PNG, JPEG, WEBP — Recommended size: 1280x720 (16:9
                        ratio)
                      </p>
                    </button>
                    <div className='flex items-center gap-3'>
                      <div className='flex-1 h-px bg-slate-100' />
                      <span className='text-sm font-bold text-slate-400'>
                        or
                      </span>
                      <div className='flex-1 h-px bg-slate-100' />
                    </div>
                    <button
                      type='button'
                      onClick={() => setShowMediaPicker(true)}
                      className='w-full flex items-center justify-center gap-2 py-3 rounded-lg bg-[#E61C24]/10 hover:bg-[#E61C24]/20 border border-[#E61C24]/20 hover:border-[#E61C24]/40 text-[#E61C24] font-bold text-base transition-all cursor-pointer'
                    >
                      <FiImage className='h-5 w-5' /> Pick from Media Library
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Hidden file input — triggered programmatically to avoid browser tooltip */}
          <input
            ref={thumbnailFileRef}
            type='file'
            accept='image/*'
            onChange={handleImageChange}
            className='hidden'
          />

          {/* Optional course trailer (YouTube / Vimeo) */}
          <div className='bg-white border border-slate-200 rounded-lg p-6 space-y-4'>
            <h3 className='text-xl font-bold text-slate-800 tracking-tight border-b border-slate-100 pb-2.5'>
              Course trailer video
            </h3>
            <div className='flex flex-col gap-2'>
              <label className='text-base font-bold text-slate-600'>
                YouTube or Vimeo URL (optional)
              </label>
              <AdminAssetInput kind='video' onUpload={([key]) => setTrailerVideoUrl(key)} />
              <input
                type='url'
                value={trailerVideoUrl}
                onChange={(e) => setTrailerVideoUrl(e.target.value)}
                placeholder='https://www.youtube.com/watch?v=… or https://vimeo.com/…'
                className='bg-slate-100 border border-slate-200 focus:border-[#E61C24]/80 focus:ring-1 focus:ring-[#E61C24]/80 text-slate-800 rounded-lg p-3 text-base font-semibold outline-none w-full transition-colors'
              />
              <p className='text-base text-slate-500'>
                Leave empty to show only the cover image. When set, the cover
                becomes the video poster on the public course page.
              </p>
            </div>
          </div>

          {/* Media Picker Modal */}
          <MediaPickerModal
            open={showMediaPicker}
            onClose={() => setShowMediaPicker(false)}
            onSelect={handleMediaPickerSelect}
            title='Pick Course Thumbnail'
          />

          {/* Study Material Cover Media Picker Modal */}
          {showMediaPickerForMaterial !== null && (
            <MediaPickerModal
              open={true}
              onClose={() => setShowMediaPickerForMaterial(null)}
              onSelect={(media: MediaItem) => {
                const updated = [...studyMaterials];
                updated[showMediaPickerForMaterial] = {
                  ...updated[showMediaPickerForMaterial],
                  coverImage: media.url,
                };
                setStudyMaterials(updated);
                setShowMediaPickerForMaterial(null);
              }}
              title='Pick Study Material Cover Image'
            />
          )}

          {/* Pricing & Status controls */}
          <div className='bg-white border border-slate-200 rounded-lg p-6 space-y-4'>
            <h3 className='text-xl font-bold text-slate-800 tracking-tight border-b border-slate-100 pb-2.5'>
              Finance & Status
            </h3>

            <fieldset className='space-y-3'>
              <legend className='font-bold text-slate-700'>Payment options</legend>
              {paymentPlanTypes.map(type => {
                const plan = paymentPlans.find(option => option.type === type);
                return (
                  <div key={type} className='rounded-lg border border-slate-200 p-4 space-y-3'>
                    <label className='flex items-center gap-2 font-semibold'>
                      <input type='checkbox' checked={!!plan} onChange={event => {
                        setPaymentPlans(plans => event.target.checked
                          ? [...plans, { type, price: type === 'one_time' && plans.length === 0 ? 0 : 1 }]
                          : plans.filter(option => option.type !== type));
                      }} />
                      {paymentPlanLabels[type]}
                    </label>
                    {plan && (
                      <div className='grid gap-3 sm:grid-cols-2'>
                        <label className='grid gap-1'>
                          Amount charged (BDT)
                          <input type='number' min={type === 'one_time' && paymentPlans.length === 1 ? 0 : 1} step='0.01' required
                            value={plan.price}
                            onChange={event => updatePlan(type, { price: Number(event.target.value) })}
                            className='rounded-lg border border-slate-200 p-2' />
                        </label>
                        <label className='grid gap-1'>
                          Regular price (optional)
                          <input type='number' min={plan.price + 0.01} step='0.01' value={plan.regularPrice ?? ''}
                            onChange={event => updatePlan(type, { regularPrice: event.target.value === '' ? undefined : Number(event.target.value) })}
                            className='rounded-lg border border-slate-200 p-2' />
                        </label>
                        {paymentPlans.length > 1 && (
                          <label className='flex items-start gap-2 sm:col-span-2'>
                            <input type='checkbox' className='mt-1.5' checked={!!plan.featured} onChange={event => {
                              const on = event.target.checked;
                              // Only one plan carries the badge.
                              setPaymentPlans(plans => plans.map(option => ({
                                ...option,
                                featured: option.type === type ? on : (on ? false : option.featured),
                              })));
                            }} />
                            <span>
                              <span className='font-semibold'>Show &ldquo;Best value&rdquo; badge on this option</span>
                              <span className='block text-slate-500'>Students see it in the enroll popup and at checkout. Only one option can have it.</span>
                            </span>
                          </label>
                        )}
                        {type !== 'one_time' && ([
                          ['noticeStartOffsetDays', 'Show notice days before due', noticeStartOffsetDays],
                          ['noticeEndOffsetDays', 'Hide notice days after due', noticeEndOffsetDays],
                          ['blockOffsetDays', 'Pause access days after due', blockOffsetDays],
                        ] as const).map(([field, label, fallback]) => (
                          <label key={field} className='grid gap-1'>
                            {label}
                            <input type='number' min={0} value={plan[field] ?? fallback}
                              onChange={event => updatePlan(type, { [field]: Number(event.target.value) })}
                              className='rounded-lg border border-slate-200 p-2' />
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
              <p className='text-base text-slate-600'>For a free course, enable only Full-course payment and set the price to zero.</p>
            </fieldset>

            {isRecurringBilling && (
              <div className='space-y-4'>
                <label className='flex items-center gap-2 font-semibold'>
                  <input type='checkbox' checked={lateFeeEnabled} onChange={event => setLateFeeEnabled(event.target.checked)} />
                  Charge a late fee
                </label>
                {lateFeeEnabled && (
                  <label className='grid gap-1'>
                    Late fee (BDT)
                    <input type='number' min={0} value={lateFeeAmount}
                      onChange={event => setLateFeeAmount(Number(event.target.value))}
                      className='rounded-lg border border-slate-200 p-2' />
                  </label>
                )}
                <details className='rounded-lg border border-slate-200 bg-slate-50 p-4'>
                  <summary className='cursor-pointer text-base font-bold text-slate-800'>
                    Renewal reminders and access
                  </summary>
                  <div className='mt-4 space-y-4'>
                    <div className='grid grid-cols-1 sm:grid-cols-3 gap-3'>
                      <div className='flex flex-col gap-2'>
                        <label
                          htmlFor='noticeStartOffsetDays'
                          className='text-sm font-bold text-slate-600'
                        >
                          Show reminder (days before due)
                        </label>
                        <input
                          id='noticeStartOffsetDays'
                          type='number'
                          min={0}
                          value={noticeStartOffsetDays}
                          onChange={(e) =>
                            setNoticeStartOffsetDays(
                              Number(e.target.value) || 0,
                            )
                          }
                          className='bg-slate-100 border border-slate-200 rounded-lg p-3 text-base font-semibold outline-none'
                        />
                      </div>
                      <div className='flex flex-col gap-2'>
                        <label
                          htmlFor='noticeEndOffsetDays'
                          className='text-sm font-bold text-slate-600'
                        >
                          Hide reminder (days after due)
                        </label>
                        <input
                          id='noticeEndOffsetDays'
                          type='number'
                          min={0}
                          value={noticeEndOffsetDays}
                          onChange={(e) =>
                            setNoticeEndOffsetDays(Number(e.target.value) || 0)
                          }
                          className='bg-slate-100 border border-slate-200 rounded-lg p-3 text-base font-semibold outline-none'
                        />
                      </div>
                      <div className='flex flex-col gap-2'>
                        <label
                          htmlFor='blockOffsetDays'
                          className='text-sm font-bold text-slate-600'
                        >
                          Pause access (days after due)
                        </label>
                        <input
                          id='blockOffsetDays'
                          type='number'
                          min={0}
                          value={blockOffsetDays}
                          onChange={(e) =>
                            setBlockOffsetDays(Number(e.target.value) || 0)
                          }
                          className='bg-slate-100 border border-slate-200 rounded-lg p-3 text-base font-semibold outline-none'
                        />
                      </div>
                    </div>

                    <div className='rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-4'>
                      <div className='flex items-start gap-3'>
                        <input
                          id='smsReminderEnabled'
                          type='checkbox'
                          checked={smsReminderEnabled}
                          onChange={(e) =>
                            setSmsReminderEnabled(e.target.checked)
                          }
                          className='mt-1 h-5 w-5 rounded border-slate-300 text-[#E61C24] focus:ring-[#E61C24]'
                        />
                        <label
                          htmlFor='smsReminderEnabled'
                          className='cursor-pointer'
                        >
                          <span className='block text-base font-bold text-slate-800'>
                            Send fee reminders by SMS
                          </span>
                          <span className='block text-base font-semibold text-slate-500 mt-1'>
                            Uses the student’s payment due date each billing
                            period.
                          </span>
                        </label>
                      </div>
                      {smsReminderEnabled && (
                        <div className='space-y-3'>
                          <div className='flex flex-col gap-2'>
                            <label
                              htmlFor='smsOffsetsText'
                              className='text-base font-bold text-slate-600'
                            >
                              Days before payment is due (comma-separated)
                            </label>
                            <input
                              id='smsOffsetsText'
                              type='text'
                              value={smsOffsetsText}
                              onChange={(e) =>
                                setSmsOffsetsText(e.target.value)
                              }
                              placeholder='5, 3, 1'
                              className='bg-white border border-slate-200 rounded-lg p-3 text-base font-semibold outline-none'
                            />
                          </div>
                          <details className='space-y-3'>
                            <summary className='cursor-pointer text-base font-semibold text-slate-700'>
                              Advanced SMS settings
                            </summary>
                            <div className='flex flex-col gap-2'>
                              <label
                                htmlFor='smsMaxMessages'
                                className='text-base font-bold text-slate-600'
                              >
                                Max SMS per billing period
                              </label>
                              <input
                                id='smsMaxMessages'
                                type='number'
                                min={0}
                                value={smsMaxMessages}
                                onChange={(e) =>
                                  setSmsMaxMessages(Number(e.target.value) || 0)
                                }
                                className='bg-white border border-slate-200 rounded-lg p-3 text-base font-semibold outline-none'
                              />
                            </div>
                          </details>
                        </div>
                      )}
                    </div>
                    <div className='rounded-lg border border-slate-200 bg-white p-4 text-base text-slate-700 space-y-2'>
                      <p className='font-bold'>
                        Example timeline · Payment due{' '}
                        {formatBdDate(exampleDue)}
                      </p>
                      {noticeStartAt &&
                        reminderEnd &&
                        noticeStartAt < reminderEnd && (
                          <p>
                            The dashboard reminder appears on{' '}
                            {formatBdDate(noticeStartAt)} and ends on{' '}
                            {formatBdDate(reminderEnd)}.
                          </p>
                        )}
                      <p>
                        Course access pauses on{' '}
                        {blockAt && formatBdDate(blockAt)} if payment is still
                        due.
                      </p>
                      {smsReminderEnabled && (
                        <p>
                          {smsMaxMessages <= 0
                            ? 'No SMS reminders are scheduled with a limit of zero.'
                            : smsDates.length
                              ? `SMS reminders are scheduled for ${smsDates.join(', ')}.`
                              : 'With no days entered, SMS reminders use the school schedule or the default of 5, 3, and 1 days before payment is due.'}
                        </p>
                      )}
                    </div>
                  </div>
                </details>
              </div>
            )}

            {/* Status Select */}
            <div className='flex flex-col gap-2'>
              <label className='text-base font-bold text-slate-600'>
                Catalog Visibility Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className='bg-slate-100 border border-slate-200 text-slate-800 rounded-lg p-3 text-base font-semibold outline-none w-full transition-colors cursor-pointer'
              >
                <option value='draft'>Draft (Restricted to Staff/Admin)</option>
                <option value='published'>
                  Published (Render on Public Landing Page)
                </option>
              </select>
            </div>
          </div>

          {/* Categories & Classifications */}
          <div className='bg-white border border-slate-200 rounded-lg p-6 space-y-4'>
            <h3 className='text-xl font-bold text-slate-800 tracking-tight border-b border-slate-100 pb-2.5'>
              Academic Scope
            </h3>

            {/* Categories Selector */}
            <div className='flex flex-col gap-2'>
              <label className='text-base font-bold text-slate-600'>
                Course Categories
              </label>
              <div className='flex gap-2'>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className='bg-slate-100 border border-slate-200 text-slate-800 rounded-lg p-3 text-base font-semibold outline-none flex-1 min-w-0 truncate transition-colors cursor-pointer'
                >
                  <option value=''>-- Select a Category --</option>
                  {categoriesOptions.map((cat) => (
                    <option
                      key={cat.id}
                      value={cat.id}
                      disabled={categories.includes(cat.id)}
                    >
                      {cat.name}
                    </option>
                  ))}
                </select>
                <button
                  type='button'
                  onClick={handleAddCategory}
                  disabled={!selectedCategory}
                  className='bg-[#E61C24] text-white px-4 rounded-lg font-bold hover:bg-[#E61C24]/90 disabled:opacity-50 transition-colors shrink-0'
                >
                  Add
                </button>
              </div>

              {/* Selected Categories List */}
              {categories.length > 0 && (
                <div className='flex flex-wrap gap-2 mt-2'>
                  {categories.map((catId) => {
                    const catName =
                      categoriesOptions.find((c) => c.id === catId)?.name ||
                      'Unknown';
                    return (
                      <span
                        key={catId}
                        className='bg-slate-100 border border-slate-200 text-slate-700 px-3 py-1.5 rounded-full text-sm font-semibold flex items-center gap-2'
                      >
                        {catName}
                        <button
                          type='button'
                          onClick={() => handleRemoveCategory(catId)}
                          className='text-slate-400 hover:text-[#E61C24] transition-colors'
                        >
                          <FiX className='h-4 w-4' />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Instructors Selector */}
            <div className='flex flex-col gap-2'>
              <label className='text-base font-bold text-slate-600'>
                Lead Mentor(s) (Instructor)
              </label>
              {user.role === 'instructor' ? (
                <div className='bg-slate-100 border border-slate-200 text-slate-500 rounded-lg p-3 text-base font-semibold select-none flex items-center gap-2'>
                  <FiInfo className='text-[#E61C24]' />
                  <span>
                    {instructorsOptions.find((ins) => ins.id === user.id)
                      ?.name || 'You (Assigned Mentor)'}
                  </span>
                </div>
              ) : (
                <>
                  <div className='flex gap-2'>
                    <select
                      value={selectedInstructor}
                      onChange={(e) => setSelectedInstructor(e.target.value)}
                      className='bg-slate-100 border border-slate-200 text-slate-800 rounded-lg p-3 text-base font-semibold outline-none flex-1 min-w-0 truncate transition-colors cursor-pointer'
                    >
                      <option value=''>-- Select an Instructor --</option>
                      <option
                        value={user.id}
                        disabled={instructors.includes(user.id)}
                      >
                        Myself ({user.role === 'admin' ? 'Admin' : 'Staff'})
                      </option>
                      {instructorsOptions.map((ins) => (
                        <option
                          key={ins.id}
                          value={ins.id}
                          disabled={instructors.includes(ins.id)}
                        >
                          {ins.name} ({ins.email})
                        </option>
                      ))}
                    </select>
                    <button
                      type='button'
                      onClick={handleAddInstructor}
                      disabled={!selectedInstructor}
                      className='bg-[#E61C24] text-white px-4 rounded-lg font-bold hover:bg-[#E61C24]/90 disabled:opacity-50 transition-colors shrink-0'
                    >
                      Add
                    </button>
                  </div>

                  {/* Selected Instructors List */}
                  {instructors.length > 0 && (
                    <div className='flex flex-wrap gap-2 mt-2'>
                      {instructors.map((insId) => {
                        const insData = instructorsOptions.find(
                          (i) => i.id === insId,
                        );
                        const insName =
                          insId === user.id
                            ? `Myself (${user.role === 'admin' ? 'Admin' : 'Staff'})`
                            : insData?.name || 'Unknown';
                        return (
                          <span
                            key={insId}
                            className='bg-slate-100 border border-slate-200 text-slate-700 px-3 py-1.5 rounded-full text-sm font-semibold flex items-center gap-2'
                          >
                            {insName}
                            <button
                              type='button'
                              onClick={() => handleRemoveInstructor(insId)}
                              className='text-slate-400 hover:text-[#E61C24] transition-colors'
                            >
                              <FiX className='h-4 w-4' />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Level Selector */}
            <div className='flex flex-col gap-2'>
              <label className='text-base font-bold text-slate-600'>
                Audience Tier Level
              </label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className='bg-slate-100 border border-slate-200 text-slate-800 rounded-lg p-3 text-base font-semibold outline-none w-full transition-colors cursor-pointer'
              >
                <option value='all'>All Levels</option>
                <option value='beginner'>Beginner</option>
                <option value='intermediate'>Intermediate</option>
                <option value='advanced'>Advanced</option>
              </select>
            </div>

            {/* Content Duration */}
            <div className='flex flex-col gap-2'>
              <label className='text-base font-bold text-slate-600'>
                Course Duration
              </label>
              <div className='flex gap-2'>
                <input
                  type='number'
                  min={0}
                  step='any'
                  inputMode='decimal'
                  value={durationAmount}
                  onChange={(e) => setDurationAmount(e.target.value)}
                  placeholder='e.g. 14'
                  aria-label='Course duration amount'
                  className='bg-slate-100 border border-slate-200 focus:border-[#E61C24]/80 focus:ring-1 focus:ring-[#E61C24]/80 text-slate-800 rounded-lg p-3 text-base font-semibold outline-none w-full transition-colors'
                />
                <select
                  value={durationUnit}
                  onChange={(e) => setDurationUnit(e.target.value as DurationUnit)}
                  aria-label='Course duration unit'
                  className='bg-slate-100 border border-slate-200 focus:border-[#E61C24]/80 focus:ring-1 focus:ring-[#E61C24]/80 text-slate-800 rounded-lg p-3 text-base font-semibold outline-none transition-colors capitalize'
                >
                  {DURATION_UNITS.map((unit) => (
                    <option key={unit} value={unit} className='capitalize'>
                      {unit}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* SEO Accordion block */}
          <div className='bg-white border border-slate-200 rounded-lg overflow-hidden'>
            <button
              type='button'
              onClick={() => setSeoOpen(!seoOpen)}
              className='w-full px-6 py-4 flex items-center justify-between font-bold text-slate-800 text-xl hover:bg-slate-100/10 transition-colors select-none'
            >
              <span>SEO Parameters</span>
              <span className='text-slate-400'>{seoOpen ? '▲' : '▼'}</span>
            </button>

            {seoOpen && (
              <div className='p-6 border-t border-slate-100 space-y-4.5 bg-slate-50'>
                <div className='flex flex-col gap-2'>
                  <label className='text-base font-bold text-slate-600'>
                    SEO Meta Title
                  </label>
                  <input
                    type='text'
                    value={metaTitle}
                    onChange={(e) => setMetaTitle(e.target.value)}
                    placeholder='Search snippet header title'
                    className='bg-slate-100 border border-slate-200 focus:border-[#E61C24]/80 focus:ring-1 focus:ring-[#E61C24]/80 text-slate-800 rounded-lg p-3 text-base font-semibold outline-none w-full transition-colors'
                  />
                </div>

                <div className='flex flex-col gap-2'>
                  <label className='text-base font-bold text-slate-600'>
                    SEO Meta Description
                  </label>
                  <textarea
                    rows={3}
                    value={metaDescription}
                    onChange={(e) => setMetaDescription(e.target.value)}
                    placeholder='Search snippet summary block (160 characters max recommendation)'
                    className='bg-slate-100 border border-slate-200 focus:border-[#E61C24]/80 focus:ring-1 focus:ring-[#E61C24]/80 text-slate-800 rounded-lg p-3 text-base font-semibold outline-none w-full transition-colors resize-none'
                  />
                </div>

                <div className='flex flex-col gap-2'>
                  <label className='text-base font-bold text-slate-600'>
                    Keywords (Comma separated)
                  </label>
                  <input
                    type='text'
                    value={keywords}
                    onChange={(e) => setKeywords(e.target.value)}
                    placeholder='e.g. Next.js, Mongoose, MongoDB, Course'
                    className='bg-slate-100 border border-slate-200 focus:border-[#E61C24]/80 focus:ring-1 focus:ring-[#E61C24]/80 text-slate-800 rounded-lg p-3 text-base font-semibold outline-none w-full transition-colors'
                  />
                </div>
              </div>
            )}
          </div>

          {/* Submit Action block */}
          <div className='bg-white border border-slate-200 rounded-lg p-6'>
            <button
              type='submit'
              disabled={isSubmitting}
              className={`w-full py-3.5 rounded-lg bg-[#E61C24] hover:bg-[#CC181F] text-white font-bold text-base shadow-lg shadow-[#E61C24]/20 hover:shadow-[#E61C24]/30 transition-all duration-300 cursor-pointer flex items-center justify-center ${
                isSubmitting ? 'opacity-50 pointer-events-none' : ''
              }`}
            >
              {isSubmitting ? (
                <div className='flex items-center gap-2'>
                  <div className='h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin' />
                  <span>Saving course to Mongoose...</span>
                </div>
              ) : savedCourseId ? (
                'Save Changes'
              ) : (
                'Publish Course Cover & Metadata'
              )}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
