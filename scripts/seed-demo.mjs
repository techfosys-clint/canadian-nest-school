/**
 * Creates (or refreshes) demo content for client presentations, in the
 * DEVELOPMENT database from .env.local:
 *
 *   1. "Spoken English Mastery (Monthly)" — a complete monthly course with
 *      plans, Bangla + English text, image, FAQs, lessons, study material and
 *      two batches (one open for joining now, one upcoming).
 *   2. "Everyday Spoken English — Sample Workbook" — a PDF eBook. The PDF is
 *      generated, then converted to protected page images exactly like the
 *      admin upload does.
 *   3. "Demo Student" — enrolled in the monthly course with the next monthly
 *      fee due in 2 days, so the dashboard shows the fee reminder + pay button.
 *
 * Safe to run again: it replaces only its own demo records.
 * Login details for the demo student are written to `.env.demo` (git-ignored).
 *
 *   node scripts/seed-demo.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import mongoose from 'mongoose'
import sharp from 'sharp'
import PDFDocument from 'pdfkit'
import bcrypt from 'bcryptjs'
import { S3Client, PutObjectCommand, ListObjectsV2Command, DeleteObjectsCommand } from '@aws-sdk/client-s3'

const ROOT = process.cwd()
const env = Object.fromEntries(
  fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]),
)
if (!env.DATABASE_URL) throw new Error('DATABASE_URL missing in .env.local')

const COURSE_SLUG = 'spoken-english-mastery-monthly'
const EBOOK_SLUG = 'everyday-spoken-english-sample-workbook'
const CATEGORY_SLUG = 'spoken-english'
const DEMO_EMAIL = 'demo.student@canadiannestschool.test'
const DEMO_PHONE = '01700000099'
const DAY = 24 * 60 * 60 * 1000

const NAVY = '#0A163A'
const RED = '#E61C24'
const MEDIA_DIR = path.join(ROOT, 'public', 'media')
const EBOOK_DIR = path.join(ROOT, 'storage', 'ebooks')
const MATERIAL_DIR = path.join(ROOT, 'storage', 'study-materials')
const DEMO_DIR = path.join(ROOT, 'storage', 'demo')
for (const dir of [MEDIA_DIR, EBOOK_DIR, MATERIAL_DIR, DEMO_DIR]) fs.mkdirSync(dir, { recursive: true })

// Same rule as lib/storage.ts: use the S3/R2 bucket when it's configured,
// otherwise the server's disk (public/media, storage/ebooks, storage/study-materials).
const useBucket = Boolean(env.S3_ENDPOINT && env.S3_BUCKET && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY)
const s3 = useBucket
  ? new S3Client({
      endpoint: env.S3_ENDPOINT,
      region: 'auto',
      credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
    })
  : null
const LOCAL_DIRS = { media: MEDIA_DIR, ebooks: EBOOK_DIR, 'study-materials': MATERIAL_DIR }

async function storeFile(folder, filename, buffer, contentType) {
  if (s3) {
    await s3.send(new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: `${folder}/${filename}`, Body: buffer, ContentType: contentType }))
  } else {
    fs.writeFileSync(path.join(LOCAL_DIRS[folder], filename), buffer)
  }
}

/** Removes earlier demo files (both bucket and local leftovers) by name prefix. */
async function removeStored(folder, prefix) {
  for (const name of fs.readdirSync(LOCAL_DIRS[folder])) {
    if (name.startsWith(prefix)) fs.rmSync(path.join(LOCAL_DIRS[folder], name), { force: true })
  }
  if (!s3) return
  const listed = await s3.send(new ListObjectsV2Command({ Bucket: env.S3_BUCKET, Prefix: `${folder}/${prefix}` }))
  const keys = (listed.Contents || []).map((o) => ({ Key: o.Key }))
  if (keys.length) await s3.send(new DeleteObjectsCommand({ Bucket: env.S3_BUCKET, Delete: { Objects: keys } }))
}

async function removeStoredKeys(folder, names) {
  for (const name of names) fs.rmSync(path.join(LOCAL_DIRS[folder], name), { force: true })
  if (s3 && names.length) {
    await s3.send(new DeleteObjectsCommand({ Bucket: env.S3_BUCKET, Delete: { Objects: names.map((n) => ({ Key: `${folder}/${n}` })) } }))
  }
}

function pdfToBuffer(build) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument(build.options)
    const chunks = []
    doc.on('data', (c) => chunks.push(c))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
    build.draw(doc)
    doc.end()
  })
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// ── Image helpers ─────────────────────────────────────────────

function coverSvg({ width, height, eyebrow, title, subtitle, footer }) {
  const lines = Array.isArray(title) ? title : [title]
  const titleSize = Math.round(width / 15)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${NAVY}"/><stop offset="1" stop-color="#16285c"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#bg)"/>
  <circle cx="${width * 0.88}" cy="${height * 0.12}" r="${width * 0.22}" fill="${RED}" fill-opacity=".18"/>
  <circle cx="${width * 0.08}" cy="${height * 0.95}" r="${width * 0.18}" fill="${RED}" fill-opacity=".12"/>
  <rect x="${width * 0.07}" y="${height * 0.14}" width="${width * 0.28}" height="${titleSize * 0.9}" rx="8" fill="${RED}"/>
  <text x="${width * 0.085}" y="${height * 0.14 + titleSize * 0.62}" font-family="Segoe UI, Arial, sans-serif" font-size="${Math.round(titleSize * 0.42)}" font-weight="700" fill="#fff">${esc(eyebrow)}</text>
  ${lines.map((line, i) => `<text x="${width * 0.07}" y="${height * 0.36 + i * titleSize * 1.15}" font-family="Segoe UI, Arial, sans-serif" font-size="${titleSize}" font-weight="700" fill="#fff">${esc(line)}</text>`).join('')}
  <text x="${width * 0.07}" y="${height * 0.36 + lines.length * titleSize * 1.15 + titleSize * 0.5}" font-family="Segoe UI, Arial, sans-serif" font-size="${Math.round(titleSize * 0.45)}" fill="#cbd5e1">${esc(subtitle)}</text>
  <rect x="${width * 0.07}" y="${height * 0.86}" width="${width * 0.06}" height="6" fill="${RED}"/>
  <text x="${width * 0.07}" y="${height * 0.93}" font-family="Segoe UI, Arial, sans-serif" font-size="${Math.round(titleSize * 0.42)}" font-weight="700" fill="#fff">${esc(footer)}</text>
</svg>`
}

async function saveMediaImage(db, baseName, svg, alt) {
  const stamp = Date.now()
  const filename = `${baseName}-${stamp}.png`
  const buffer = await sharp(Buffer.from(svg)).png().toBuffer()
  await storeFile('media', filename, buffer, 'image/png')
  const meta = await sharp(buffer).metadata()
  const sizes = {}
  for (const conf of [
    { name: 'thumbnail', w: 400, h: 300 },
    { name: 'card', w: 800, h: 450 },
    { name: 'hero', w: 1920, h: 1080 },
  ]) {
    const sub = `${baseName}-${stamp}-${conf.name}.webp`
    const out = await sharp(buffer).resize(conf.w, conf.h, { fit: 'cover', withoutEnlargement: true }).webp().toBuffer()
    await storeFile('media', sub, out, 'image/webp')
    sizes[conf.name] = { url: `/media/${sub}`, width: conf.w, height: conf.h, filename: sub }
  }
  const doc = {
    filename,
    mimeType: 'image/png',
    filesize: buffer.length,
    width: meta.width,
    height: meta.height,
    alt,
    url: `/media/${filename}`,
    sizes,
    createdAt: new Date(),
    updatedAt: new Date(),
  }
  const { insertedId } = await db.collection('media').insertOne(doc)
  return { id: insertedId, url: doc.url }
}

// ── eBook pages (SVG → PNG) and the PDF built from them ──────

const EBOOK_PAGES = [
  { kind: 'cover' },
  { heading: 'How to use this workbook', body: [
    'Read each lesson out loud. Speaking is a skill you build with your voice.',
    'Practise the dialogues with a friend or family member.',
    'Record yourself once a week and listen for progress.',
    'Tick the checklist at the end of each unit.',
  ] },
  { heading: 'Unit 1 · Greetings', body: [
    'Hello! How are you today?  —  I’m fine, thank you. And you?',
    'Good morning! Nice to meet you.  —  Nice to meet you too.',
    'Practice: Greet three people today using a full sentence.',
    'Tip: Smile and make eye contact. It makes English feel natural.',
  ] },
  { heading: 'Unit 2 · Introducing yourself', body: [
    'My name is Rahim. I’m from Dhaka.',
    'I work as a teacher. / I’m a student at ___ school.',
    'In my free time, I like reading and playing football.',
    'Practice: Write and say a 5-sentence introduction about you.',
  ] },
  { heading: 'Unit 3 · Daily routine', body: [
    'I wake up at 6 o’clock. Then I have breakfast with my family.',
    'I usually go to work by bus. It takes about thirty minutes.',
    'In the evening, I help my children with their homework.',
    'Practice: Describe your day using first, then, after that, finally.',
  ] },
  { heading: 'Unit 4 · Asking for help', body: [
    'Excuse me, could you help me, please?',
    'Sorry, could you say that again more slowly?',
    'Where is the nearest pharmacy?  —  It’s next to the bank.',
    'Practice: Ask two polite questions in a shop this week.',
  ] },
  { heading: 'Unit 5 · Speaking on the phone', body: [
    'Hello, this is Nadia. May I speak to Mr. Karim, please?',
    'I’m calling about my appointment tomorrow.',
    'Could you text me the address, please? Thank you so much!',
    'Practice: Role-play a phone call booking a class.',
  ] },
  { heading: 'Review & checklist', body: [
    '☐  I can greet people and introduce myself.',
    '☐  I can describe my daily routine in order.',
    '☐  I can ask for help politely.',
    '☐  I can make a simple phone call in English.',
  ] },
]

function pageSvg(page, index, total) {
  const W = 1240, H = 1754
  if (page.kind === 'cover') {
    return coverSvg({
      width: W, height: H,
      eyebrow: 'SAMPLE WORKBOOK',
      title: ['Everyday', 'Spoken English'],
      subtitle: 'Practical lessons for real conversations',
      footer: 'Canadian Nest School',
    })
  }
  const lines = page.body.map((t, i) =>
    `<text x="110" y="${520 + i * 150}" font-family="Segoe UI, Arial, sans-serif" font-size="40" fill="#1f2937">${esc(t)}</text>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <rect width="100%" height="100%" fill="#ffffff"/>
  <rect width="100%" height="150" fill="${NAVY}"/>
  <text x="110" y="95" font-family="Segoe UI, Arial, sans-serif" font-size="36" font-weight="700" fill="#fff">Everyday Spoken English</text>
  <text x="${W - 110}" y="95" text-anchor="end" font-family="Segoe UI, Arial, sans-serif" font-size="32" fill="#cbd5e1">Canadian Nest School</text>
  <rect x="110" y="300" width="90" height="10" fill="${RED}"/>
  <text x="110" y="400" font-family="Segoe UI, Arial, sans-serif" font-size="64" font-weight="700" fill="${NAVY}">${esc(page.heading)}</text>
  ${lines}
  <line x1="110" y1="${H - 140}" x2="${W - 110}" y2="${H - 140}" stroke="#e5e7eb" stroke-width="3"/>
  <text x="${W / 2}" y="${H - 80}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="32" fill="#6b7280">Page ${index + 1} of ${total}</text>
</svg>`
}

async function buildEbook() {
  const pngs = []
  for (const [i, page] of EBOOK_PAGES.entries()) {
    pngs.push(await sharp(Buffer.from(pageSvg(page, i, EBOOK_PAGES.length))).png().toBuffer())
  }
  // The PDF (for showing the admin upload) is made from the same pages.
  const pdfPath = path.join(DEMO_DIR, 'everyday-spoken-english-sample-workbook.pdf')
  await new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 0, autoFirstPage: false, info: { Title: 'Everyday Spoken English — Sample Workbook', Author: 'Canadian Nest School' } })
    const out = fs.createWriteStream(pdfPath)
    doc.pipe(out)
    for (const png of pngs) {
      doc.addPage({ size: 'A4', margin: 0 })
      doc.image(png, 0, 0, { width: doc.page.width, height: doc.page.height })
    }
    doc.end()
    out.on('finish', resolve)
    out.on('error', reject)
  })
  // Same output as the admin PDF import: 1600px-wide WebP pages, random names.
  const keys = []
  for (const png of pngs) {
    const key = `${crypto.randomUUID()}.webp`
    const webp = await sharp(png).resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 85 }).toBuffer()
    await storeFile('ebooks', key, webp, 'image/webp')
    keys.push(key)
  }
  return { pdfPath, keys, coverPng: pngs[0], samplePng: pngs[2] }
}

// ── Study material (a real PDF worksheet) ─────────────────────

async function buildWorksheet() {
  const filename = `spoken-english-week-1-worksheet-${Date.now()}.pdf`
  const pdf = await pdfToBuffer({
    options: { size: 'A4', margin: 56, info: { Title: 'Week 1 Speaking Worksheet', Author: 'Canadian Nest School' } },
    draw: (doc) => {
    doc.fillColor(NAVY).fontSize(22).text('Week 1 Speaking Worksheet', { underline: false })
    doc.moveDown(0.3).fillColor('#6b7280').fontSize(12).text('Spoken English Mastery · Canadian Nest School')
    doc.moveDown(1.2).fillColor('#111827').fontSize(13)
    const tasks = [
      'Introduce yourself in 5 sentences (name, city, work/study, hobby, goal).',
      'Describe your morning routine using: first, then, after that, finally.',
      'Ask three polite questions you might use in a shop.',
      'Record a 60-second voice note and share it in the class group.',
    ]
    tasks.forEach((t, i) => doc.text(`${i + 1}. ${t}`).moveDown(0.8))
    doc.moveDown(1).fillColor(RED).fontSize(12).text('Tip: Speak slowly and clearly. Confidence grows with practice!')
    },
  })
  await storeFile('study-materials', filename, pdf, 'application/pdf')
  return `/api/study-materials/download?file=${filename}`
}

// ── Main ──────────────────────────────────────────────────────

await mongoose.connect(env.DATABASE_URL)
const db = mongoose.connection.db
const now = new Date()

// Instructor: the first admin/instructor account that already exists.
const instructor =
  (await db.collection('users').findOne({ role: 'instructor' })) ||
  (await db.collection('users').findOne({ _id: new mongoose.Types.ObjectId('6a403904494392c8c47720da') })) ||
  (await db.collection('users').findOne({ role: 'admin' }))
if (!instructor) throw new Error('No admin/instructor account found to assign as instructor.')

// Clean previous demo run (only our own records).
const oldCourse = await db.collection('courses').findOne({ slug: COURSE_SLUG })
const oldStudent = await db.collection('students').findOne({ email: DEMO_EMAIL })
if (oldCourse) {
  await db.collection('lessons').deleteMany({ course: oldCourse._id })
  await db.collection('batches').deleteMany({ course: oldCourse._id })
  await db.collection('enrollments').deleteMany({ course: oldCourse._id })
  await db.collection('courses').deleteOne({ _id: oldCourse._id })
}
if (oldStudent) {
  await db.collection('enrollments').deleteMany({ student: oldStudent._id })
  await db.collection('orders').deleteMany({ student: oldStudent._id })
  await db.collection('students').deleteOne({ _id: oldStudent._id })
}
const oldEbook = await db.collection('products').findOne({ slug: EBOOK_SLUG })
await removeStoredKeys('ebooks', oldEbook?.ebookPages || [])
await db.collection('products').deleteOne({ slug: EBOOK_SLUG })
await removeStored('media', 'spoken-english-mastery-monthly-')
await removeStored('media', 'everyday-spoken-english-')
await removeStored('media', 'demo-student-avatar-')
await db.collection('media').deleteMany({ filename: /^demo-student-avatar-/ })
await removeStored('study-materials', 'spoken-english-week-1-worksheet-')
await db.collection('media').deleteMany({ filename: /^spoken-english-mastery-monthly-/ })

// Category
let category = await db.collection('categories').findOne({ slug: CATEGORY_SLUG })
if (!category) {
  const { insertedId } = await db.collection('categories').insertOne({
    name: 'Spoken English', nameBn: 'স্পোকেন ইংলিশ', slug: CATEGORY_SLUG, createdAt: now, updatedAt: now,
  })
  category = { _id: insertedId }
}

// Images
const courseImage = await saveMediaImage(
  db,
  'spoken-english-mastery-monthly',
  coverSvg({ width: 1600, height: 900, eyebrow: 'MONTHLY PROGRAM', title: ['Spoken English', 'Mastery'], subtitle: 'Live classes · Daily practice · Real conversations', footer: 'Canadian Nest School' }),
  'Spoken English Mastery monthly course',
)

const worksheetUrl = await buildWorksheet()

// Course
const plans = [
  { type: 'monthly', price: 1500, noticeStartOffsetDays: 5, noticeEndOffsetDays: 2, blockOffsetDays: 2 },
  { type: 'two_month', price: 2800, regularPrice: 3000, noticeStartOffsetDays: 7, noticeEndOffsetDays: 2, blockOffsetDays: 2 },
  { type: 'quarterly', price: 4000, regularPrice: 4500, noticeStartOffsetDays: 10, noticeEndOffsetDays: 3, blockOffsetDays: 3 },
]
const courseId = new mongoose.Types.ObjectId()
const batch1Id = new mongoose.Types.ObjectId()
const batch2Id = new mongoose.Types.ObjectId()
const oid = () => new mongoose.Types.ObjectId()

await db.collection('courses').insertOne({
  _id: courseId,
  title: 'Spoken English Mastery (Monthly)',
  titleBn: 'স্পোকেন ইংলিশ মাস্টারি (মাসিক)',
  slug: COURSE_SLUG,
  summary: 'Speak English with confidence in 3 months through live classes, daily speaking practice and personal feedback.',
  summaryBn: 'লাইভ ক্লাস, প্রতিদিনের অনুশীলন আর ব্যক্তিগত ফিডব্যাকের মাধ্যমে ৩ মাসে আত্মবিশ্বাসের সাথে ইংরেজি বলুন।',
  description:
    '<p>Spoken English Mastery is a <strong>monthly program</strong> for learners who understand English but feel shy or stuck when speaking.</p>' +
    '<h3>How it works</h3><ul><li>Two live speaking classes every week with a dedicated instructor</li><li>Short recorded lessons you can replay any time</li><li>Weekly worksheets, quizzes and a speaking assignment</li><li>Personal feedback on your pronunciation and fluency</li></ul>' +
    '<p>Pay monthly and stay as long as you need. Most learners feel a real difference within the first month.</p>',
  descriptionBn:
    '<p>স্পোকেন ইংলিশ মাস্টারি একটি <strong>মাসিক প্রোগ্রাম</strong> — যারা ইংরেজি বোঝেন কিন্তু বলতে গেলে আটকে যান, তাদের জন্য।</p>' +
    '<h3>কীভাবে চলে</h3><ul><li>প্রতি সপ্তাহে দুটি লাইভ স্পিকিং ক্লাস</li><li>যেকোনো সময় দেখার মতো ছোট রেকর্ডেড লেসন</li><li>সাপ্তাহিক ওয়ার্কশিট, কুইজ ও স্পিকিং অ্যাসাইনমেন্ট</li><li>উচ্চারণ ও সাবলীলতা নিয়ে ব্যক্তিগত ফিডব্যাক</li></ul>' +
    '<p>মাসে মাসে ফি দিন, যতদিন প্রয়োজন থাকুন। বেশিরভাগ শিক্ষার্থী প্রথম মাসেই পার্থক্য টের পান।</p>',
  price: 1500,
  thumbnail: courseImage.id,
  category: category._id,
  categories: [category._id],
  instructor: instructor._id,
  instructors: [instructor._id],
  status: 'published',
  duration: '18 hours',
  level: 'beginner',
  whatYouWillLearn: [
    'Introduce yourself and hold everyday conversations with confidence',
    'Pronounce common English sounds clearly',
    'Use the right tense when talking about your day, plans and past',
    'Handle phone calls, shopping and travel situations in English',
    'Think in English instead of translating word by word',
  ].map((outcome) => ({ _id: oid(), outcome })),
  whatYouWillLearnBn: [
    'আত্মবিশ্বাসের সাথে নিজের পরিচয় দেওয়া ও রোজকার কথোপকথন',
    'সাধারণ ইংরেজি ধ্বনির পরিষ্কার উচ্চারণ',
    'দিন, পরিকল্পনা ও অতীত নিয়ে কথা বলতে সঠিক টেন্স ব্যবহার',
    'ফোন কল, কেনাকাটা ও ভ্রমণের পরিস্থিতিতে ইংরেজি বলা',
    'অনুবাদ না করে সরাসরি ইংরেজিতে ভাবা',
  ].map((outcome) => ({ _id: oid(), outcome })),
  requirements: [
    'Basic reading knowledge of English (Class 5 level or above)',
    'A smartphone or computer with internet for live classes',
    '20–30 minutes a day for practice',
  ].map((requirement) => ({ _id: oid(), requirement })),
  requirementsBn: [
    'ইংরেজি পড়ার প্রাথমিক জ্ঞান (৫ম শ্রেণি বা তার বেশি)',
    'লাইভ ক্লাসের জন্য ইন্টারনেটসহ স্মার্টফোন বা কম্পিউটার',
    'প্রতিদিন ২০–৩০ মিনিট অনুশীলনের সময়',
  ].map((requirement) => ({ _id: oid(), requirement })),
  seo: {
    metaTitle: 'Spoken English Mastery (Monthly)',
    metaDescription: 'A monthly spoken English program with live classes, daily practice and personal feedback. Pay monthly, cancel any time.',
    keywords: 'spoken english, monthly course, english speaking, live class, bangladesh',
    metaTitleBn: 'স্পোকেন ইংলিশ মাস্টারি (মাসিক)',
    metaDescriptionBn: 'লাইভ ক্লাস, প্রতিদিনের অনুশীলন ও ব্যক্তিগত ফিডব্যাকসহ মাসিক স্পোকেন ইংলিশ প্রোগ্রাম।',
  },
  studyMaterials: [
    { _id: oid(), title: 'Week 1 Speaking Worksheet (PDF)', url: worksheetUrl, materialType: 'pdf', coverImage: '' },
    { _id: oid(), title: 'Batch 1 · Pronunciation Guide (PDF)', url: worksheetUrl, materialType: 'pdf', coverImage: '', batch: batch1Id },
    { _id: oid(), title: 'Cambridge Dictionary (pronunciation)', url: 'https://dictionary.cambridge.org/', materialType: 'link', coverImage: '' },
  ],
  modules: ['Speaking Foundations', 'Everyday Conversations', 'Fluency Practice'],
  billingType: 'monthly',
  paymentPlans: plans,
  monthlyFee: 1500,
  twoMonthFee: 2800,
  quarterlyFee: 4000,
  lateFeeEnabled: true,
  lateFeeAmount: 100,
  noticeStartOffsetDays: 5,
  noticeEndOffsetDays: 2,
  blockOffsetDays: 2,
  smsReminderEnabled: true,
  smsOffsetDaysBeforeEnd: [5, 3, 1],
  smsMaxMessagesPerPeriod: 3,
  trailerVideoUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
  faqSource: 'course',
  courseFaqs: [
    { q: 'How do the monthly payments work?', a: 'You pay for one month when you join. A few days before the next month starts you get a reminder and a "Pay fee" button in your dashboard.',
      qb: 'মাসিক ফি কীভাবে দিতে হয়?', ab: 'ভর্তির সময় এক মাসের ফি দিন। পরের মাস শুরুর কয়েকদিন আগে ড্যাশবোর্ডে রিমাইন্ডার ও "ফি দিন" বাটন দেখতে পাবেন।' },
    { q: 'Can I pay for two or three months at once?', a: 'Yes. Choose the 2-month or 3-month plan at checkout and save up to ৳500.',
      qb: 'একসাথে দুই বা তিন মাসের ফি দেওয়া যাবে?', ab: 'হ্যাঁ। চেকআউটে ২ বা ৩ মাসের প্ল্যান বেছে নিন এবং ৳৫০০ পর্যন্ত সাশ্রয় করুন।' },
    { q: 'What if I miss a live class?', a: 'Every live class is followed by a short recorded lesson and worksheet, so you can catch up any time.',
      qb: 'লাইভ ক্লাস মিস করলে কী হবে?', ab: 'প্রতিটি লাইভ ক্লাসের পর একটি রেকর্ডেড লেসন ও ওয়ার্কশিট থাকে, তাই যেকোনো সময় পুষিয়ে নিতে পারবেন।' },
    { q: 'Will I get a certificate?', a: 'Yes. Finish the lessons and leave a review to download your certificate.',
      qb: 'সার্টিফিকেট পাব?', ab: 'হ্যাঁ। লেসন শেষ করে রিভিউ দিলে সার্টিফিকেট ডাউনলোড করতে পারবেন।' },
  ].map((f) => ({ _id: oid(), question: f.q, answer: f.a, questionBn: f.qb, answerBn: f.ab })),
  createdAt: now,
  updatedAt: now,
  __v: 0,
})

// Batches: Batch 1 is running and still open for joining; Batch 2 is upcoming.
const batch1Start = new Date(now.getTime() - 28 * DAY)
await db.collection('batches').insertMany([
  {
    _id: batch1Id, name: 'Batch 1 · Evening (Sat & Tue, 8 PM)', course: courseId, instructor: instructor._id,
    startDate: batch1Start, endDate: new Date(batch1Start.getTime() + 90 * DAY),
    joinOpensAt: new Date(now.getTime() - 35 * DAY), joinClosesAt: new Date(now.getTime() + 14 * DAY),
    status: 'active', students: [], maxStudents: 30, createdAt: now, updatedAt: now, __v: 0,
  },
  {
    _id: batch2Id, name: 'Batch 2 · Morning (Sun & Wed, 9 AM)', course: courseId, instructor: instructor._id,
    startDate: new Date(now.getTime() + 33 * DAY), endDate: new Date(now.getTime() + 123 * DAY),
    joinOpensAt: new Date(now.getTime() + 3 * DAY), joinClosesAt: new Date(now.getTime() + 40 * DAY),
    status: 'upcoming', students: [], maxStudents: 30, createdAt: now, updatedAt: now, __v: 0,
  },
])

// Lessons
const tomorrow8pmBd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 14, 0, 0)) // 8 PM Dhaka
const lessonBase = { course: courseId, batch: null, hasDefaultDelivery: true, totalMarks: 100, livePlatform: 'zoom', autoGenerateZoom: false, reminderSent: false, quizQuestions: [], createdAt: now, updatedAt: now, __v: 0 }
await db.collection('lessons').insertMany([
  { ...lessonBase, title: 'Welcome & how this course works (free preview)', slug: `${COURSE_SLUG}-welcome`, order: 1, moduleName: 'Speaking Foundations', moduleOrder: 1,
    lessonType: 'recorded', videoUrl: 'https://www.youtube.com/watch?v=M7lc1UVf-VE', duration: 6, isPreviewable: true,
    content: '<p>Meet your instructor, see how live classes and practice work, and set your speaking goal.</p>' },
  { ...lessonBase, title: 'Clear pronunciation: vowel sounds', slug: `${COURSE_SLUG}-vowels`, order: 2, moduleName: 'Speaking Foundations', moduleOrder: 2,
    lessonType: 'recorded', videoUrl: 'https://www.youtube.com/watch?v=YE7VzlLtp-4', duration: 14, isPreviewable: false,
    content: '<p>Practise the short and long vowel sounds that change meaning, like <em>ship</em> and <em>sheep</em>.</p>' },
  { ...lessonBase, title: 'Live class: Introducing yourself', slug: `${COURSE_SLUG}-live-intro`, order: 3, moduleName: 'Everyday Conversations', moduleOrder: 1,
    lessonType: 'live', liveUrl: 'https://zoom.us/j/0000000000', liveDate: tomorrow8pmBd, duration: 60, isPreviewable: false,
    content: '<p>Bring your 5-sentence introduction. We will practise in pairs and give feedback.</p>' },
  { ...lessonBase, title: 'Daily routine conversations', slug: `${COURSE_SLUG}-daily-routine`, order: 4, moduleName: 'Everyday Conversations', moduleOrder: 2,
    lessonType: 'recorded', videoUrl: 'https://www.youtube.com/watch?v=eRsGyueVLvQ', duration: 12, isPreviewable: false,
    content: '<p>Use <strong>first, then, after that, finally</strong> to describe your day naturally.</p>' },
  { ...lessonBase, title: 'Quiz: Everyday English', slug: `${COURSE_SLUG}-quiz-1`, order: 5, moduleName: 'Everyday Conversations', moduleOrder: 3,
    lessonType: 'quiz', totalMarks: 30, duration: 10, isPreviewable: false,
    quizQuestions: [
      { questionText: 'Which reply is correct for "How are you?"', options: ['I am fine, thank you.', 'I am 25 years.', 'Yes, I do.'], correctAnswerIndex: 0 },
      { questionText: 'Choose the polite question:', options: ['Give me water.', 'Could I have some water, please?', 'Water now.'], correctAnswerIndex: 1 },
      { questionText: '"I ___ to work by bus every day."', options: ['goes', 'going', 'go'], correctAnswerIndex: 2 },
    ] },
  { ...lessonBase, title: 'Speaking assignment: 60-second introduction', slug: `${COURSE_SLUG}-assignment-1`, order: 6, moduleName: 'Fluency Practice', moduleOrder: 1,
    lessonType: 'assignment', totalMarks: 20, duration: 15, isPreviewable: false,
    content: '<p>Record a 60-second video introducing yourself. Upload it to Google Drive and paste the share link here.</p>' },
])

// eBook product (from a generated PDF, converted like the admin upload)
const ebook = await buildEbook()
const coverFile = `everyday-spoken-english-cover-${Date.now()}.png`
await storeFile('media', coverFile, await sharp(ebook.coverPng).resize({ width: 1000 }).png().toBuffer(), 'image/png')
const sampleFile = `everyday-spoken-english-sample-page-${Date.now()}.png`
await storeFile('media', sampleFile, await sharp(ebook.samplePng).resize({ width: 1000 }).png().toBuffer(), 'image/png')
const { insertedId: ebookId } = await db.collection('products').insertOne({
  title: 'Everyday Spoken English — Sample Workbook',
  slug: EBOOK_SLUG,
  shortDescription: 'An 8-page practice workbook with greetings, introductions, daily routines and phone English. Read it online in your dashboard.',
  description:
    '<h2>Speak everyday English with confidence</h2>' +
    '<p>This workbook turns common real-life situations into short, practical speaking lessons. Each unit has model sentences and a practice task.</p>' +
    '<h3>Inside</h3><ul><li>Greetings and small talk</li><li>Introducing yourself</li><li>Talking about your daily routine</li><li>Asking for help politely</li><li>Speaking on the phone</li><li>Review checklist</li></ul>' +
    '<p><strong>Digital eBook:</strong> read it online in your Canadian Nest School dashboard. Each copy is personalised to the buyer.</p>',
  price: 249,
  comparePrice: 349,
  thumbnail: `/media/${coverFile}`,
  images: [`/media/${coverFile}`, `/media/${sampleFile}`],
  productType: 'ebook',
  introVideo: '',
  ebookPages: ebook.keys,
  author: 'Canadian Nest School',
  sku: 'CNS-EBOOK-002',
  category: 'English Learning',
  stock: null,
  status: 'published',
  seo: {
    metaTitle: 'Everyday Spoken English — Sample Workbook',
    metaDescription: 'A practical 8-page spoken English workbook: greetings, introductions, daily routine, asking for help and phone English.',
    keywords: 'spoken english ebook, english workbook, everyday english, bangladesh',
  },
  createdAt: now,
  updatedAt: now,
  __v: 0,
})

// Demo student with the next monthly fee due in 2 days
const password = crypto.randomBytes(6).toString('base64url')
const studentId = new mongoose.Types.ObjectId()
// The dashboard requires a profile photo, so give the demo student an avatar.
const avatar = await saveMediaImage(
  db,
  'demo-student-avatar',
  `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="720"><rect width="100%" height="100%" fill="${NAVY}"/><circle cx="400" cy="360" r="250" fill="${RED}"/><text x="400" y="430" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="200" font-weight="700" fill="#fff">DS</text></svg>`,
  'Demo Student Profile Picture',
)
await db.collection('students').insertOne({
  _id: studentId,
  email: DEMO_EMAIL,
  password: await bcrypt.hash(password, 10),
  name: 'Demo Student',
  phone: DEMO_PHONE,
  profilePic: avatar.id,
  status: 'active',
  sessionVersion: 0,
  createdAt: batch1Start,
  updatedAt: now,
  __v: 0,
})
const paidUntil = new Date(now.getTime() + 2 * DAY)
const enrolledAt = new Date(batch1Start.getTime() + 1 * DAY)
await db.collection('enrollments').insertOne({
  student: studentId,
  course: courseId,
  paymentStatus: 'completed',
  pricePaid: 1500,
  merchantTransactionId: `DEMO${Date.now().toString(36).toUpperCase()}`,
  paymentReference: `DEMO-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
  billingName: 'Demo Student',
  billingPhone: DEMO_PHONE,
  completedLessons: [],
  billingType: 'monthly',
  paymentPlanSnapshot: plans[0],
  paymentTermsAcceptedAt: enrolledAt,
  accessStatus: 'active',
  batch: batch1Id,
  calendarBillingAnchor: batch1Start,
  billingCycleAnchor: enrolledAt,
  paidUntil,
  initialPaymentAmount: 1500,
  initialPaymentPeriodEnd: paidUntil,
  createdAt: enrolledAt,
  updatedAt: now,
  __v: 0,
})
await db.collection('batches').updateOne({ _id: batch1Id }, { $addToSet: { students: studentId } })

// The demo student also owns the eBook (a paid digital order), so the
// protected reader can be shown from My Orders.
const ebookOrderAt = new Date(now.getTime() - 5 * DAY)
await db.collection('orders').insertOne({
  student: studentId,
  items: [{ product: ebookId, title: 'Everyday Spoken English — Sample Workbook', price: 249, quantity: 1 }],
  totalAmount: 249,
  paymentStatus: 'completed',
  orderStatus: 'delivered',
  paymentReference: `DEMO-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
  merchantTransactionId: `DEMOORD${Date.now().toString(36).toUpperCase()}`,
  shippingName: 'Demo Student',
  shippingPhone: DEMO_PHONE,
  shippingAddress: 'Digital delivery',
  createdAt: ebookOrderAt,
  updatedAt: ebookOrderAt,
  __v: 0,
})

fs.writeFileSync(
  path.join(ROOT, '.env.demo'),
  [
    '# Demo accounts created by scripts/seed-demo.mjs (development database only)',
    `DEMO_STUDENT_NAME=Demo Student`,
    `DEMO_STUDENT_PHONE=${DEMO_PHONE}`,
    `DEMO_STUDENT_EMAIL=${DEMO_EMAIL}`,
    `DEMO_STUDENT_PASSWORD=${password}`,
    `DEMO_COURSE_URL=/courses/${COURSE_SLUG}`,
    `DEMO_EBOOK_URL=/shop/${EBOOK_SLUG}`,
    `DEMO_EBOOK_PDF=storage/demo/everyday-spoken-english-sample-workbook.pdf`,
    '',
  ].join('\n'),
)

console.log(JSON.stringify({
  course: `/courses/${COURSE_SLUG}`,
  ebook: `/shop/${EBOOK_SLUG}`,
  ebookPages: ebook.keys.length,
  pdf: path.relative(ROOT, ebook.pdfPath),
  feeDue: paidUntil.toISOString(),
  instructor: instructor.name,
  credentials: '.env.demo',
  storage: useBucket ? 'S3/R2 bucket' : 'local disk',
}, null, 2))
await mongoose.disconnect()
