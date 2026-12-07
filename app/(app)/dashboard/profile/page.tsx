 
'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import React, { useEffect, useRef, useState } from 'react';
import {
  FiAward,
  FiCamera,
  FiLock,
  FiMail,
  FiPhone,
  FiSave,
  FiUser,
} from 'react-icons/fi';
import Swal from 'sweetalert2';
import { isValidBdPhone, normalizePhone } from '@/lib/phone';
import { clearSessionCache } from '@/lib/client/sessionUser';

const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface UserProfile {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  profilePic?: string | null;
  role: string;
  certificateName?: string;
  missingForCertificate?: ('certificateName' | 'photo')[];
}

const CERTIFICATE_NAME_PATTERN = /^[A-Za-z][A-Za-z .'-]{1,79}$/;

export default function StudentProfile() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [certificateName, setCertificateName] = useState('');
  // Arrived from a certificate download that needs these details first.
  const [forCertificate, setForCertificate] = useState(false);
  // Phone change: the new number must be confirmed with an SMS code.
  const [phoneOtp, setPhoneOtp] = useState('');
  const [otpSentTo, setOtpSentTo] = useState<string | null>(null);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [imageFile, setImageFile] = useState<{
    base64: string;
    name: string;
    mimeType: string;
  } | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  // Password fields
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  useEffect(() => {
    async function fetchProfile() {
      try {
        const res = await fetch('/api/auth/me');
        const data = await res.json();

        if (
          !res.ok ||
          !data.authenticated ||
          (data.user.role !== 'student' && data.user.role !== 'admin')
        ) {
          router.push('/login');
          return;
        }

        setUser(data.user);
        setName(data.user.name || '');
        setPhone(data.user.phone || '');
        setEmail(data.user.email || '');
        setCertificateName(data.user.certificateName || '');
        setForCertificate(
          new URLSearchParams(window.location.search).get('for') ===
            'certificate',
        );
        setImagePreview(data.user.profilePic || null);
      } catch (err) {
        console.error('Error loading profile:', err);
        router.push('/login');
      } finally {
        setLoading(false);
      }
    }
    fetchProfile();
  }, [router]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset so picking the same file again still triggers onChange.
    e.target.value = '';

    if (!PHOTO_TYPES.includes(file.type)) {
      Swal.fire({
        icon: 'error',
        title: 'Unsupported File',
        text: 'Please choose a JPG, PNG or WebP image.',
        confirmButtonColor: '#E61C24',
      });
      return;
    }

    if (file.size > PHOTO_MAX_BYTES) {
      Swal.fire({
        icon: 'error',
        title: 'File Too Large',
        text: 'Profile photo must be 5 MB or smaller.',
        confirmButtonColor: '#E61C24',
      });
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      setImagePreview(base64String);
      setImageFile({
        base64: base64String,
        name: file.name,
        mimeType: file.type,
      });
    };
    reader.readAsDataURL(file);
  };

  const originalPhone = user?.phone ? normalizePhone(user.phone) : '';
  const enteredPhone = phone.trim() ? normalizePhone(phone) : '';
  const phoneChanged = !!enteredPhone && enteredPhone !== originalPhone;
  const codeSentForEntered = phoneChanged && otpSentTo === enteredPhone;

  const handleSendPhoneOtp = async () => {
    if (!isValidBdPhone(enteredPhone)) {
      Swal.fire({
        icon: 'error',
        title: 'Invalid Number',
        text: 'Enter a valid mobile number (01XXXXXXXXX).',
        confirmButtonColor: '#E61C24',
      });
      return;
    }

    setSendingOtp(true);
    try {
      const res = await fetch('/api/auth/change-phone/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: enteredPhone }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not send the code.');
      }
      setOtpSentTo(enteredPhone);
      setPhoneOtp('');
      Swal.fire({
        icon: 'success',
        title: 'Code Sent',
        text: `We sent a code to ${enteredPhone}. Enter it below, then save.`,
        confirmButtonColor: '#E61C24',
      });
    } catch (err: any) {
      Swal.fire({
        icon: 'error',
        title: 'Could Not Send Code',
        text: err.message || 'Please try again.',
        confirmButtonColor: '#E61C24',
      });
    } finally {
      setSendingOtp(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      Swal.fire({
        icon: 'error',
        title: 'Validation Error',
        text: 'Please enter your full name.',
        confirmButtonColor: '#E61C24',
      });
      return;
    }

    const isStudent = user?.role === 'student';
    if (
      isStudent &&
      certificateName.trim() &&
      !CERTIFICATE_NAME_PATTERN.test(certificateName.trim())
    ) {
      Swal.fire({
        icon: 'error',
        title: 'Certificate Name',
        text: 'Write the certificate name in English letters only (e.g. Nusrat Jahan).',
        confirmButtonColor: '#E61C24',
      });
      return;
    }

    if (!enteredPhone) {
      Swal.fire({
        icon: 'error',
        title: 'Validation Error',
        text: 'Please enter your mobile number.',
        confirmButtonColor: '#E61C24',
      });
      return;
    }

    if (phoneChanged && (!codeSentForEntered || !phoneOtp.trim())) {
      Swal.fire({
        icon: 'error',
        title: 'Verify Your New Number',
        text: codeSentForEntered
          ? 'Enter the code sent to your new mobile number.'
          : 'Tap "Send code" to verify your new mobile number before saving.',
        confirmButtonColor: '#E61C24',
      });
      return;
    }

    // Password fields validation
    if (currentPassword || newPassword || confirmNewPassword) {
      if (!currentPassword) {
        Swal.fire({
          icon: 'error',
          title: 'Validation Error',
          text: 'Please enter your current password to set a new password.',
          confirmButtonColor: '#E61C24',
        });
        return;
      }
      if (newPassword.length < 6) {
        Swal.fire({
          icon: 'error',
          title: 'Validation Error',
          text: 'New password must be at least 6 characters long.',
          confirmButtonColor: '#E61C24',
        });
        return;
      }
      if (newPassword !== confirmNewPassword) {
        Swal.fire({
          icon: 'error',
          title: 'Validation Error',
          text: 'New password and confirmation do not match.',
          confirmButtonColor: '#E61C24',
        });
        return;
      }
    }

    setSaving(true);
    try {
      const res = await fetch('/api/auth/update-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phone: enteredPhone,
          phoneOtp: phoneChanged ? phoneOtp.trim() : undefined,
          profilePic: imageFile,
          currentPassword: currentPassword || undefined,
          newPassword: newPassword || undefined,
          ...(user?.role === 'student'
            ? { certificateName: certificateName.trim(), email: email.trim() }
            : {}),
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        clearSessionCache();
        Swal.fire({
          icon: 'success',
          title: 'Profile Updated',
          text: 'Your profile has been updated successfully.',
          timer: 1500,
          showConfirmButton: false,
        });

        // Clear password fields
        setCurrentPassword('');
        setNewPassword('');
        setConfirmNewPassword('');

        // Back to certificates once the missing details are in; otherwise
        // reload so both layouts pick up the changes.
        const nowComplete =
          (data.user?.missingForCertificate?.length ?? 0) === 0;
        setTimeout(() => {
          if (forCertificate && nowComplete) {
            window.location.href = '/dashboard/certificates';
          } else {
            window.location.reload();
          }
        }, 1500);
      } else {
        throw new Error(data.error || 'Failed to update profile.');
      }
    } catch (err: any) {
      console.error('Update profile failed:', err);
      Swal.fire({
        icon: 'error',
        title: 'Update Failed',
        text: err.message || 'An error occurred while saving changes.',
        confirmButtonColor: '#E61C24',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className='min-h-screen flex items-center justify-center bg-zinc-50/50'>
        <div className='flex flex-col items-center gap-4'>
          <div className='h-12 w-12 border-4 border-[#E61C24] border-t-transparent rounded-full animate-spin' />
          <p className='text-base font-bold text-zinc-600'>
            Loading profile data...
          </p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  const getInitials = (nameStr: string) => {
    return nameStr
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .substring(0, 2);
  };

  return (
    <div className='container mx-auto px-6 py-8 pb-16'>
      {/* Page Title & Heading */}
      <div className='mb-8 select-none'>
        <span className='inline-flex items-center justify-center px-4 py-1.5 rounded-lg bg-[#E61C24]/15 border border-[#E61C24]/30 text-base font-bold text-[#E61C24] uppercase tracking-wider mb-3'>
          Account Settings
        </span>
        <h1 className='text-3xl font-bold font-display text-zinc-900 leading-tight'>
          My Profile
        </h1>
        <p className='text-base font-semibold text-zinc-400 mt-1'>
          Manage your account details, password, and profile photo.
        </p>
      </div>

      {user.role === 'student' &&
        (user.missingForCertificate?.length ?? 0) > 0 && (
          <div
            className={`mb-8 rounded-lg border p-5 flex gap-3 ${forCertificate ? 'border-[#E61C24]/40 bg-[#E61C24]/5' : 'border-amber-200 bg-amber-50'}`}
          >
            <FiAward className='h-6 w-6 shrink-0 text-[#E61C24] mt-0.5' />
            <div>
              <p className='text-base font-bold text-zinc-800'>
                {forCertificate
                  ? 'One step left before your certificate'
                  : 'Needed only for your certificate'}
              </p>
              <p className='text-base text-zinc-600 mt-1'>
                Please add{' '}
                {user
                  .missingForCertificate!.map((field) =>
                    field === 'photo'
                      ? 'a student photo'
                      : 'the name to print on the certificate (in English)',
                  )
                  .join(' and ')}
                . Classes work without it.
              </p>
            </div>
          </div>
        )}

      {/* Main Profile Design Layout */}
      <div className='grid grid-cols-1 lg:grid-cols-3 gap-8'>
        {/* Left Card: Avatar & Image Preview Control */}
        <div className='bg-white rounded-lg border border-zinc-200/80 p-6 text-center flex flex-col items-center justify-center self-start select-none'>
          <div
            className='relative group mb-6 cursor-pointer'
            onClick={() => fileInputRef.current?.click()}
          >
            {/* Profile Avatar circle with hover effect */}
            <div className='h-32 w-32 rounded-full border-2 border-[#E61C24]/20 bg-zinc-100 flex items-center justify-center overflow-hidden transition-all duration-300 group-hover:scale-105 group-hover:border-[#E61C24]'>
              {imagePreview ? (
                <Image
                  src={imagePreview}
                  alt={name}
                  className='h-full w-full object-cover'
                  width={100}
                  height={100}
                />
              ) : (
                <span className='text-2xl font-bold text-[#E61C24]'>
                  {getInitials(name)}
                </span>
              )}
            </div>

            {/* Glowing camera hover badge overlay */}
            <div className='absolute bottom-1 right-1 h-9 w-9 bg-[#E61C24] hover:bg-[#E61C24]/90 text-white rounded-full flex items-center justify-center transition-transform duration-300 group-hover:scale-110'>
              <FiCamera className='h-4.5 w-4.5' />
            </div>
          </div>

          <input
            type='file'
            ref={fileInputRef}
            onChange={handleImageChange}
            accept='image/jpeg,image/png,image/webp'
            className='hidden'
          />

          <h3 className='text-lg font-bold text-zinc-800'>
            {name || 'Student Account'}
          </h3>
          <p className='text-base font-semibold text-[#E61C24] mt-1 uppercase tracking-wider'>
            {['admin', 'staff', 'instructor'].includes(user.role)
              ? 'student'
              : user.role}
          </p>
          <p className='text-base font-semibold text-zinc-400 mt-4 leading-relaxed max-w-xs'>
            Upload the student’s photo (JPG, PNG or WebP, up to 5 MB, ideally
            10:9 e.g. 800×720 px) with their face centered. Other ratios are
            cropped automatically.
          </p>

          <button
            onClick={() => fileInputRef.current?.click()}
            className='mt-6 px-5 py-2.5 rounded-lg border border-zinc-200 hover:border-zinc-350 hover:bg-zinc-50 text-zinc-600 font-bold text-base transition-all duration-300 w-full flex items-center justify-center gap-2 cursor-pointer'
          >
            <FiCamera className='h-4.5 w-4.5' />
            <span>Upload Student Photo</span>
          </button>
        </div>

        {/* Right Card: Main Profile Edit Form */}
        <div className='lg:col-span-2 bg-white rounded-lg border border-zinc-200/80 p-6 md:p-8'>
          <h2 className='text-xl font-bold text-zinc-800 mb-6 pb-3 border-b border-zinc-100 flex items-center gap-2.5 select-none'>
            <FiUser className='text-[#E61C24] h-5 w-5' />
            <span>Student Information</span>
          </h2>

          <form onSubmit={handleSubmit} className='space-y-6'>
            {/* Full Name input */}
            <div className='space-y-2'>
              <label
                htmlFor='name'
                className='text-base font-bold text-zinc-700 block'
              >
                Student Name <span className='text-red-500'>*</span>
              </label>
              <div className='relative flex items-center rounded-lg bg-zinc-50 border border-zinc-200 focus-within:border-[#E61C24]/60 transition-colors'>
                <FiUser className='absolute left-3.5 h-4.5 w-4.5 text-zinc-400' />
                <input
                  id='name'
                  type='text'
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Student's full name"
                  className='bg-transparent border-none outline-none w-full pl-11 pr-4 py-3.5 text-base font-semibold text-zinc-800 placeholder-zinc-400'
                />
              </div>
              <p className='text-base font-semibold text-zinc-500 select-none'>
                Use the learner’s name, not the parent’s.
              </p>
            </div>

            {user.role === 'student' && (
              <div className='space-y-2'>
                <label
                  htmlFor='certificateName'
                  className='text-base font-bold text-zinc-700 block'
                >
                  Name on Certificate (English)
                </label>
                <div
                  className={`relative flex items-center rounded-lg bg-zinc-50 border focus-within:border-[#E61C24]/60 transition-colors ${forCertificate && user.missingForCertificate?.includes('certificateName') ? 'border-[#E61C24]/60' : 'border-zinc-200'}`}
                >
                  <FiAward className='absolute left-3.5 h-4.5 w-4.5 text-zinc-400' />
                  <input
                    id='certificateName'
                    type='text'
                    lang='en'
                    autoComplete='name'
                    value={certificateName}
                    onChange={(e) => setCertificateName(e.target.value)}
                    placeholder='e.g. Nusrat Jahan'
                    className='bg-transparent border-none outline-none w-full pl-11 pr-4 py-3.5 text-base font-semibold text-zinc-800 placeholder-zinc-400'
                  />
                </div>
                <p className='text-base font-semibold text-zinc-500 select-none'>
                  Printed exactly like this on every certificate. Use the
                  student’s full name in English letters.
                </p>
              </div>
            )}

            <div className='space-y-2'>
              <label
                htmlFor='email'
                className='text-base font-bold text-zinc-700 block'
              >
                Email{' '}
                {user.role === 'student' && (
                  <span className='font-normal text-zinc-500'>(optional)</span>
                )}
              </label>
              {user.role === 'student' ? (
                <div className='relative flex items-center rounded-lg bg-zinc-50 border border-zinc-200 focus-within:border-[#E61C24]/60 transition-colors'>
                  <FiMail className='absolute left-3.5 h-4.5 w-4.5 text-zinc-400' />
                  <input
                    id='email'
                    type='email'
                    autoComplete='email'
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder='student@example.com'
                    className='bg-transparent border-none outline-none w-full pl-11 pr-4 py-3.5 text-base font-semibold text-zinc-800 placeholder-zinc-400'
                  />
                </div>
              ) : (
                <div className='relative flex items-center rounded-lg bg-zinc-100 border border-zinc-200/80 select-none'>
                  <FiMail className='absolute left-3.5 h-4.5 w-4.5 text-zinc-400' />
                  <input
                    id='email'
                    type='email'
                    disabled
                    value={user.email || ''}
                    className='bg-transparent border-none outline-none w-full pl-11 pr-4 py-3.5 text-base font-semibold text-zinc-500 cursor-not-allowed'
                  />
                  <FiLock className='absolute right-3.5 h-4 w-4 text-zinc-400' />
                </div>
              )}
              {user.role === 'student' && (
                <p className='text-base font-semibold text-zinc-500 select-none'>
                  For receipts and updates. You always sign in with your
                  mobile number.
                </p>
              )}
            </div>

            {/* Phone Number Input */}
            <div className='space-y-2'>
              <label
                htmlFor='phone'
                className='text-base font-bold text-zinc-700 block'
              >
                Student Mobile Number
              </label>
              <div className='relative flex items-center rounded-lg bg-zinc-50 border border-zinc-200 focus-within:border-[#E61C24]/60 transition-colors'>
                <FiPhone className='absolute left-3.5 h-4.5 w-4.5 text-zinc-400' />
                <input
                  id='phone'
                  type='tel'
                  inputMode='numeric'
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder='01XXXXXXXXX'
                  className='bg-transparent border-none outline-none w-full pl-11 pr-4 py-3.5 text-base font-semibold text-zinc-800 placeholder-zinc-400'
                />
                {phoneChanged && (
                  <button
                    type='button'
                    onClick={handleSendPhoneOtp}
                    disabled={sendingOtp}
                    className='shrink-0 mr-2 px-4 py-2 rounded-lg bg-[#E61C24] hover:bg-[#E61C24]/90 disabled:bg-[#E61C24]/50 text-white text-base font-bold transition-colors cursor-pointer'
                  >
                    {sendingOtp
                      ? 'Sending...'
                      : codeSentForEntered
                        ? 'Resend code'
                        : 'Send code'}
                  </button>
                )}
              </div>
              {phoneChanged && (
                <p className='text-base font-semibold text-zinc-500 select-none'>
                  To change your number, we&apos;ll send a code to the new
                  number by SMS.
                </p>
              )}
              {codeSentForEntered && (
                <div className='space-y-2 pt-1'>
                  <label
                    htmlFor='phoneOtp'
                    className='text-base font-bold text-zinc-700 block'
                  >
                    Code sent to {otpSentTo}
                  </label>
                  <input
                    id='phoneOtp'
                    type='text'
                    inputMode='numeric'
                    autoComplete='one-time-code'
                    maxLength={8}
                    value={phoneOtp}
                    onChange={(e) =>
                      setPhoneOtp(e.target.value.replace(/[^0-9]/g, ''))
                    }
                    placeholder='Enter the code'
                    className='w-full rounded-lg bg-zinc-50 border border-zinc-200 focus:border-[#E61C24]/60 outline-none px-4 py-3.5 text-base font-semibold text-zinc-800 placeholder-zinc-400 tracking-widest'
                  />
                </div>
              )}
            </div>

            {/* Change Password Section */}
            <h2 className='text-xl font-bold text-zinc-800 pt-6 mt-6 border-t border-zinc-100 pb-3 flex items-center gap-2.5 select-none'>
              <FiLock className='text-[#E61C24] h-5 w-5' />
              <span>Change Password</span>
            </h2>
            <p className='text-base font-semibold text-zinc-400 -mt-2 mb-4 select-none'>
              {
                'Leave these fields blank if you do not want to update your password.'
              }
            </p>

            <div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
              {/* Current Password */}
              <div className='space-y-2 md:col-span-2'>
                <label
                  htmlFor='currentPassword'
                  className='text-base font-bold text-zinc-700 block'
                >
                  Current Password
                </label>
                <div className='relative flex items-center rounded-lg bg-zinc-50 border border-zinc-200 focus-within:border-[#E61C24]/60 transition-colors'>
                  <FiLock className='absolute left-3.5 h-4.5 w-4.5 text-zinc-400' />
                  <input
                    id='currentPassword'
                    type='password'
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder='Enter current password'
                    className='bg-transparent border-none outline-none w-full pl-11 pr-4 py-3.5 text-base font-semibold text-zinc-800 placeholder-zinc-400'
                  />
                </div>
              </div>

              {/* New Password */}
              <div className='space-y-2'>
                <label
                  htmlFor='newPassword'
                  className='text-base font-bold text-zinc-700 block'
                >
                  New Password
                </label>
                <div className='relative flex items-center rounded-lg bg-zinc-50 border border-zinc-200 focus-within:border-[#E61C24]/60 transition-colors'>
                  <FiLock className='absolute left-3.5 h-4.5 w-4.5 text-zinc-400' />
                  <input
                    id='newPassword'
                    type='password'
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder='Enter new password (min. 6 chars)'
                    className='bg-transparent border-none outline-none w-full pl-11 pr-4 py-3.5 text-base font-semibold text-zinc-800 placeholder-zinc-400'
                  />
                </div>
              </div>

              {/* Confirm New Password */}
              <div className='space-y-2'>
                <label
                  htmlFor='confirmNewPassword'
                  className='text-base font-bold text-zinc-700 block'
                >
                  Confirm New Password
                </label>
                <div className='relative flex items-center rounded-lg bg-zinc-50 border border-zinc-200 focus-within:border-[#E61C24]/60 transition-colors'>
                  <FiLock className='absolute left-3.5 h-4.5 w-4.5 text-zinc-400' />
                  <input
                    id='confirmNewPassword'
                    type='password'
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder='Confirm new password'
                    className='bg-transparent border-none outline-none w-full pl-11 pr-4 py-3.5 text-base font-semibold text-zinc-800 placeholder-zinc-400'
                  />
                </div>
              </div>
            </div>

            {/* Form Actions */}
            <div className='pt-4 border-t border-zinc-100 flex items-center justify-end select-none'>
              <button
                type='submit'
                disabled={saving}
                className='px-8 py-3.5 bg-[#E61C24] hover:bg-[#E61C24]/95 disabled:bg-[#E61C24]/50 text-white font-bold text-base rounded-lg transition-all duration-300 flex items-center gap-2 cursor-pointer'
              >
                {saving ? (
                  <>
                    <div className='h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin' />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <FiSave className='h-5 w-5' />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
