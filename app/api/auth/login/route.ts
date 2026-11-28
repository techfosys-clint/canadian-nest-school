import { comparePasswords, signToken } from '@/lib/auth/auth';
import { isSuspendedStatus, SUSPENDED_MESSAGE } from '@/lib/auth/accountStatus';
import { Student } from '@/lib/db/models/Student';
import { User } from '@/lib/db/models/User';
import { connectToDatabase } from '@/lib/db/mongodb';
import { normalizePhone } from '@/lib/phone';
import { clearFailures, isRateLimited, recordFailure } from '@/lib/rateLimit';
import { getClientIp } from '@/lib/clientIp';
import { NextResponse } from 'next/server';

const LOGIN_IP_MAX_FAILURES = 30;
const LOGIN_IP_WINDOW_SECONDS = 60;
const LOGIN_ACCOUNT_MAX_FAILURES = 10;
const LOGIN_ACCOUNT_WINDOW_SECONDS = 15 * 60;

export async function POST(request: Request) {
  try {
    // ═══════════════════════════════════════════════════════
    // Rate limiting (wrong passwords only; correct logins never count):
    // - per network address: 30 a minute. Generous, because many students
    //   on the same mobile network share one address.
    // - per account: 10 per 15 minutes, which stops password guessing even
    //   when the attacker keeps changing address.
    // ═══════════════════════════════════════════════════════
    const ipKey = `login_ip_${getClientIp(request.headers)}`;
    const ipLimit = isRateLimited(ipKey, LOGIN_IP_MAX_FAILURES);
    if (ipLimit.limited) {
      return NextResponse.json(
        {
          success: false,
          error: `Too many login attempts. Please try again in ${ipLimit.resetIn} seconds.`,
          code: 'RATE_LIMIT_EXCEEDED',
        },
        { status: 429 },
      );
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON format' },
        { status: 400 },
      );
    }

    const { email, password, portal } = body;

    if (!email || !password) {
      return NextResponse.json(
        {
          success: false,
          error: 'Email or Mobile Number and password are required.',
        },
        { status: 400 },
      );
    }

    const identifier = String(email).toLowerCase().trim();
    // Students are stored with normalizePhone() (01XXXXXXXXX). Login must use
    // the same form or "01771-172812" / "+8801..." won't match after register.
    // Skip emails (even ones with digits like user123@gmail.com).
    const looksLikePhone = !identifier.includes('@') && /\d/.test(identifier);
    const phoneIdentifier = looksLikePhone ? normalizePhone(identifier) : null;
    const query = {
      $or: [
        { email: identifier },
        ...(phoneIdentifier
          ? Array.from(new Set([phoneIdentifier, identifier])).map((phone) => ({
              phone,
            }))
          : []),
      ],
    };

    // Per-account limit, keyed on the normalized email/phone being tried.
    const accountKey = `login_acct_${phoneIdentifier || identifier}`;
    const accountLimit = isRateLimited(accountKey, LOGIN_ACCOUNT_MAX_FAILURES);
    if (accountLimit.limited) {
      const minutes = Math.max(1, Math.ceil(accountLimit.resetIn / 60));
      return NextResponse.json(
        {
          success: false,
          error: `Too many wrong passwords for this account. Please try again in ${minutes} minute${minutes === 1 ? '' : 's'}, or reset your password.`,
          code: 'RATE_LIMIT_EXCEEDED',
        },
        { status: 429 },
      );
    }

    await connectToDatabase();

    let verifiedDoc: any = null;
    let collectionSlug: 'students' | 'users' = 'users';
    let role = 'student';

    // The admin portal must never authenticate a student account — only
    // look in the staff/admin/instructor collection there, regardless of
    // whether a Student happens to share the same email/phone+password.
    if (portal !== 'admin') {
      const student = await Student.findOne(query).populate('profilePic');
      if (student) {
        const isMatch = await comparePasswords(
          password,
          student.password || '',
        );
        if (isMatch) {
          verifiedDoc = student;
          collectionSlug = 'students';
          role = 'student';
        }
      }
    }

    // If not found or password mismatch, try staff/admin
    if (!verifiedDoc) {
      const user = await User.findOne(query).populate('profilePic');

      if (user) {
        const isMatch = await comparePasswords(password, user.password || '');
        if (isMatch) {
          verifiedDoc = user;
          collectionSlug = 'users';
          role = user.role || 'staff';
        }
      }
    }

    if (!verifiedDoc) {
      recordFailure(ipKey, LOGIN_IP_WINDOW_SECONDS);
      recordFailure(accountKey, LOGIN_ACCOUNT_WINDOW_SECONDS);
      return NextResponse.json(
        {
          success: false,
          error: 'Authentication failed. Invalid email or password.',
        },
        { status: 401 },
      );
    }

    // Correct password: forget earlier wrong attempts for this account.
    clearFailures(accountKey);

    // Suspended accounts can't sign in (checked only after the password
    // matched, so this doesn't reveal which accounts exist).
    if (isSuspendedStatus(verifiedDoc.status)) {
      return NextResponse.json(
        { success: false, error: SUSPENDED_MESSAGE, code: 'ACCOUNT_SUSPENDED' },
        { status: 403 },
      );
    }

    // 3. Generate token
    const token = signToken({
      id: verifiedDoc._id.toString(),
      email: verifiedDoc.email,
      role: role,
      sv: Number(verifiedDoc.sessionVersion || 0),
    });

    let studentId: string | undefined;
    if (role === 'student') {
      try {
        const { ensureStudentId } = await import('@/lib/students/studentId');
        studentId = await ensureStudentId(verifiedDoc);
      } catch (idErr) {
        console.error('ensureStudentId on login failed:', idErr);
        studentId = verifiedDoc.studentId || undefined;
      }
    }

    // 4. Resolve profile picture URL
    let profilePicUrl = null;
    if (verifiedDoc.profilePic) {
      if (typeof verifiedDoc.profilePic === 'object') {
        profilePicUrl = verifiedDoc.profilePic.url || null;
      }
    }

    const safeUser = {
      id: verifiedDoc._id.toString(),
      name: verifiedDoc.name,
      email: verifiedDoc.email,
      phone: verifiedDoc.phone,
      studentId,
      profilePic: profilePicUrl,
      role: role,
    };

    const response = NextResponse.json({
      success: true,
      message: 'Logged in successfully.',
      user: safeUser,
      token: token,
    });

    // Set standard JWT cookie. maxAge must match signToken's 365d expiry —
    // a shorter cookie lifetime silently expires the session cookie while
    // the JWT itself is still valid, causing spurious 401s on actions like
    // saving a course after a couple of hours of active use.
    const cookieOptions = {
      name: collectionSlug === 'students' ? 'student-token' : 'payload-token',
      value: token,
      httpOnly: true,
      path: '/',
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax' as const,
      maxAge: 60 * 60 * 24 * 365, // 365 days, matching the JWT's own expiry
    };

    response.cookies.set(cookieOptions);

    return response;
  } catch (error: any) {
    console.error('Login Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Invalid email or password.',
      },
      { status: 401 },
    );
  }
}
