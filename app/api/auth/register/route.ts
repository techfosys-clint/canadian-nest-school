import { NextResponse } from 'next/server'
import { connectToDatabase } from '@/lib/db/mongodb'
import { Student } from '@/lib/db/models/Student'
import { User } from '@/lib/db/models/User'
import { Media } from '@/lib/db/models/Media'
import { OtpVerification } from '@/lib/db/models/OtpVerification'
import { hashPassword, verifyToken } from '@/lib/auth/auth'
import crypto from 'crypto'
import { rateLimit } from '@/lib/rateLimit'
import { normalizePhone } from '@/lib/phone'
import { cookies } from 'next/headers'
import { parseProfileImage } from '@/lib/profileImage'
import { getClientIp } from '@/lib/clientIp'
import { sanitizePermissions } from '@/lib/auth/adminAreas'

export async function POST(request: Request) {
  try {
    // Rate limiting — 20 sign-ups per network address per hour. Generous on
    // purpose: many students share one mobile-network address, and every
    // student sign-up already needs an SMS code (3 codes / phone / 10 min).
    const clientIP = getClientIp(request.headers)
    const { allowed, resetIn } = rateLimit(`reg_${clientIP}`, 20, 3600)

    if (!allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `Too many registration attempts. Please try again in ${resetIn} seconds.`,
          code: 'RATE_LIMIT_EXCEEDED',
        },
        { status: 429 }
      )
    }

    let body
    try {
      body = await request.json()
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON format' },
        { status: 400 }
      )
    }

    const { name, email, password, phone: rawPhone, profilePic, role, permissions, designation } = body
    const targetRole = role || 'student'
    const phone = rawPhone ? normalizePhone(rawPhone) : undefined

    // 1. Basic validation
    if (!name || !password) {
      return NextResponse.json(
        { success: false, error: 'Name and password are required fields.' },
        { status: 400 }
      )
    }

    if (targetRole === 'student' && !phone) {
      return NextResponse.json(
        { success: false, error: 'Phone number is required.' },
        { status: 400 }
      )
    }

    // Students sign up with mobile + OTP + password; email is optional and
    // can be added later from the profile. Staff accounts still need one.
    const emailLower = email ? String(email).toLowerCase().trim() : ''
    if (!emailLower && targetRole !== 'student') {
      return NextResponse.json(
        { success: false, error: 'Email is required.' },
        { status: 400 }
      )
    }

    if (password.length < 6) {
      return NextResponse.json(
        { success: false, error: 'Password must be at least 6 characters long.' },
        { status: 400 }
      )
    }

    await connectToDatabase()

    // 2. Check for duplicate email/phone across collections
    if (emailLower) {
      const existingStudent = await Student.findOne({ email: emailLower })
      const existingUser = await User.findOne({ email: emailLower })

      if (existingStudent || existingUser) {
        return NextResponse.json(
          { success: false, error: 'Email is already registered.' },
          { status: 400 }
        )
      }
    }

    if (targetRole === 'student') {
      // The phone is the login, so it must be free.
      const [phoneStudent, phoneUser] = await Promise.all([
        Student.exists({ phone }),
        User.exists({ phone }),
      ])
      if (phoneStudent || phoneUser) {
        return NextResponse.json(
          { success: false, error: 'This mobile number already has an account. Please sign in.' },
          { status: 400 }
        )
      }
    }

    if (targetRole === 'student') {
      // 2b. Require a verified OTP for this phone number before registering
      const otpRecord = await OtpVerification.findOne({ phone })
      if (!otpRecord || !otpRecord.verified || otpRecord.expiresAt < new Date()) {
        return NextResponse.json(
          { success: false, error: 'Phone number is not verified. Please verify the OTP first.' },
          { status: 400 }
        )
      }
    }

    // 3. Role Security Verification
    const sensitiveRoles = ['admin', 'staff', 'instructor']
    let isFirstAdmin = false

    if (sensitiveRoles.includes(targetRole)) {
      const adminCount = await User.countDocuments({ role: 'admin' })
      isFirstAdmin = targetRole === 'admin' && adminCount === 0

      // If no admin exists in the system yet, allow creating the first admin
      if (adminCount > 0) {
        const adminSecretHeader = request.headers.get('x-admin-secret')
        const expectedSecret = process.env.ADMIN_REGISTRATION_SECRET
        const isSecretValid = Boolean(
          adminSecretHeader &&
          expectedSecret &&
          adminSecretHeader.length === expectedSecret.length &&
          crypto.timingSafeEqual(Buffer.from(adminSecretHeader), Buffer.from(expectedSecret))
        )

        if (!isSecretValid) {
          // Fallback: check if currently logged-in user is an Admin
          const cookieStore = await cookies()
          const token = cookieStore.get('payload-token')?.value
          const decoded = token ? verifyToken(token) : null
          const isCurrentAdmin = decoded && decoded.role === 'admin'

          if (!isCurrentAdmin) {
            return NextResponse.json(
              {
                success: false,
                error: 'Forbidden: You do not have permissions to register users with sensitive roles. Provide a valid x-admin-secret header or authenticate as Admin.',
              },
              { status: 403 }
            )
          }
        }
      }
    }


    // 4. Process profile picture if provided (either pre-existing ID string or base64 object)
    let profilePicId: string | undefined = undefined
    if (profilePic && typeof profilePic === 'string') {
      profilePicId = profilePic
    } else if (profilePic && typeof profilePic === 'object' && profilePic.base64) {
      // Type comes from the file's real bytes; the client's name/MIME is ignored.
      const parsed = parseProfileImage(profilePic.base64)
      if (!parsed.ok) {
        return NextResponse.json(
          { success: false, error: parsed.error },
          { status: 400 }
        )
      }
      try {
        const buffer = parsed.buffer
        const base = String(emailLower || 'student').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60) || 'student'
        const fileName = `${base}_profile_${Date.now()}${parsed.ext}`
        const mimeType = parsed.mimeType

        const { uploadToStorage } = await import('@/lib/storage')
        const fileUrl = await uploadToStorage(
          buffer,
          fileName,
          'media',
          mimeType,
        )

        // Create Media Document in MongoDB
        const mediaDoc = await Media.create({
          filename: fileName,
          mimeType: mimeType,
          filesize: buffer.length,
          alt: `${name} Profile Picture`,
          url: fileUrl || `/media/${fileName}`,
        })
        profilePicId = mediaDoc._id.toString()
      } catch (uploadError) {
        console.error('Failed to upload profile picture:', uploadError)
      }
    }

    // 5. Hash Password & Register User in appropriate collection
    const hashedPassword = await hashPassword(password)
    let newUser: any
    let staffEmailSent = false

    if (targetRole === 'student') {
      const { allocateStudentId } = await import('@/lib/students/studentId')
      const studentId = await allocateStudentId()
      newUser = await Student.create({
        name,
        email: emailLower || undefined,
        password: hashedPassword,
        phone,
        studentId,
        profilePic: profilePicId || undefined,
        status: 'active',
      })

      // OTP is single-use — remove it now that registration is complete
      await OtpVerification.deleteOne({ phone })
    } else {
      newUser = await User.create({
        name,
        email: emailLower,
        password: hashedPassword,
        phone: phone || undefined,
        profilePic: profilePicId || undefined,
        role: targetRole,
        designation: designation || undefined,
        showOnInstructorsPage:
          body.showOnInstructorsPage === true || targetRole === 'instructor',
        permissions: sanitizePermissions(targetRole, permissions),
        isSuperAdmin: isFirstAdmin,
      })

      // Send onboarding email notification to new staff member
      try {
        const { sendStaffRegistrationEmail } = await import('@/lib/email')
        staffEmailSent = await sendStaffRegistrationEmail(emailLower, name, targetRole, password)
      } catch (emailErr) {
        console.error('Failed to send registration email to staff:', emailErr)
      }

      // The root setup wizard is single-use — clear the token once the first admin exists
      if (targetRole === 'admin') {
        const { SetupToken } = await import('@/lib/db/models/SetupToken')
        await SetupToken.deleteMany({})
      }
    }

    // 6. Resolve profile pic URL for response
    let profilePicUrl = null
    if (profilePicId) {
      const media = await Media.findById(profilePicId)
      profilePicUrl = media?.url || null
    }

    const safeUser = {
      id: newUser._id.toString(),
      name: newUser.name,
      email: newUser.email,
      phone: newUser.phone,
      studentId:
        targetRole === 'student' ? newUser.studentId || undefined : undefined,
      profilePic: profilePicUrl,
      role: targetRole === 'student' ? 'student' : newUser.role,
      createdAt: newUser.createdAt,
      updatedAt: newUser.updatedAt,
    }

    return NextResponse.json({
      success: true,
      message: `${targetRole.charAt(0).toUpperCase() + targetRole.slice(1)} registered successfully.`,
      user: safeUser,
      ...(targetRole !== 'student' ? { emailSent: staffEmailSent } : {}),
    }, { status: 201 })

  } catch (error: any) {
    console.error('Registration Error:', error)
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'An error occurred during registration.',
      },
      { status: 400 }
    )
  }
}
