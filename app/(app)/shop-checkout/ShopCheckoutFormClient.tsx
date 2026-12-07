'use client';

import MobileAuthFlow, {
  type MobileAuthUser,
} from '@/components/MobileAuthFlow';
import { useCart } from '@/context/CartContext';
import { parseJsonResponse } from '@/lib/safeJson';
import {
  bangladeshDivisions,
  parseDeliveryAddress,
  type DeliveryAddress,
} from '@/lib/shippingAddress';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  FiBookOpen,
  FiCheckCircle,
  FiChevronLeft,
  FiPhone,
  FiShoppingBag,
  FiUser,
} from 'react-icons/fi';

interface UserSession {
  id: string;
  name: string;
  email?: string;
  phone?: string;
}

const DIVISION_BN: Record<string, string> = {
  Barishal: 'বরিশাল',
  Chattogram: 'চট্টগ্রাম',
  Dhaka: 'ঢাকা',
  Khulna: 'খুলনা',
  Mymensingh: 'ময়মনসিংহ',
  Rajshahi: 'রাজশাহী',
  Rangpur: 'রংপুর',
  Sylhet: 'সিলেট',
};

export default function ShopCheckoutFormClient({ lang }: { lang?: string }) {
  const router = useRouter();
  // Bangla by default (like the course checkout); ?lang=en shows English.
  const bn = lang !== 'en';
  const label = (en: string, bangla: string) => (bn ? bangla : en);
  const money = (n: number) => `৳${n.toLocaleString(bn ? 'bn-BD' : 'en-BD')}`;
  const { items, authLoading, userId, refreshAuth, clearCart } = useCart();

  const needsShipping = items.some((item) => !item.digital);
  const [user, setUser] = useState<UserSession | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [shippingName, setShippingName] = useState('');
  const [shippingPhone, setShippingPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState<DeliveryAddress>({
    street: '',
    area: '',
    city: '',
    district: '',
    division: '',
    postalCode: '',
    landmark: '',
    country: 'Bangladesh',
  });
  const [deliveryMessage, setDeliveryMessage] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [acceptedRefundPolicy, setAcceptedRefundPolicy] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;

    async function getSession() {
      try {
        const res = await fetch('/api/auth/me');
        const data = await res.json();
        if (res.ok && data.authenticated) {
          setUser(data.user);
          setShippingName(data.user.name || '');
          setShippingPhone(data.user.phone || '');
        } else {
          setUser(null);
        }
      } catch (err) {
        console.error('Session verify failed:', err);
        setUser(null);
      } finally {
        setLoadingSession(false);
      }
    }

    getSession();
  }, [authLoading, userId]);

  useEffect(() => {
    if (authLoading || loadingSession) return;
    if (userId && items.length === 0) {
      router.replace('/shop/cart');
    }
  }, [authLoading, loadingSession, userId, items.length, router]);

  const handleAuthSuccess = async (authUser: MobileAuthUser) => {
    setUser(authUser);
    setShippingName(authUser.name || '');
    setShippingPhone(authUser.phone || '');
    await refreshAuth();
  };

  const totalPrice = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setOrderError(null);

    if (
      !shippingName.trim() ||
      !shippingPhone.trim() ||
      (needsShipping && !parseDeliveryAddress(deliveryAddress))
    ) {
      setOrderError(
        label(
          'Please enter your name, phone number and complete delivery address. Use a four-digit postal code if provided.',
          'আপনার নাম, ফোন নম্বর ও পূর্ণ ডেলিভারি ঠিকানা লিখুন। পোস্ট কোড দিলে ৪ সংখ্যার হতে হবে।',
        ),
      );
      return;
    }

    if (items.length === 0) {
      setOrderError(label('Your cart is empty.', 'আপনার কার্ট খালি।'));
      return;
    }

    if (!acceptedRefundPolicy) {
      setOrderError(
        label(
          'Please agree to the Return & Refund Policy to place your order.',
          'অর্ডার করতে রিটার্ন ও রিফান্ড পলিসিতে সম্মতি দিন।',
        ),
      );
      return;
    }

    setPlacingOrder(true);
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
          shippingName,
          shippingPhone,
          deliveryMessage: needsShipping ? deliveryMessage.trim() : undefined,
          deliveryAddress: needsShipping ? deliveryAddress : undefined,
          acceptRefundPolicy: acceptedRefundPolicy,
        }),
      });

      const data = await parseJsonResponse(response);

      if (response.ok && data.success && data.redirectUrl) {
        clearCart();
        window.location.href = data.redirectUrl;
        return;
      }

      throw new Error(
        data.error || label('Failed to place order.', 'অর্ডার করা যায়নি।'),
      );
    } catch (err: any) {
      setOrderError(
        err.message ||
          label(
            'There was an issue processing your order.',
            'আপনার অর্ডার প্রক্রিয়া করতে সমস্যা হয়েছে।',
          ),
      );
    } finally {
      setPlacingOrder(false);
    }
  };

  if (authLoading || loadingSession) {
    return (
      <div className='min-h-screen flex items-center justify-center bg-zinc-50'>
        <div className='flex flex-col items-center gap-4'>
          <div className='h-12 w-12 border-4 border-[#E61C24] border-t-transparent rounded-full animate-spin' />
          <p className='text-base font-bold text-zinc-600'>
            {label('Loading Checkout...', 'চেকআউট লোড হচ্ছে...')}
          </p>
        </div>
      </div>
    );
  }

  // Guest: show mobile-first auth instead of redirecting to /login
  if (!userId || !user) {
    return (
      <div className='container mx-auto px-6 pt-28 pb-16'>
        <Link
          href='/shop/cart'
          className='inline-flex items-center gap-2 text-base font-bold text-zinc-500 hover:text-zinc-900 transition-colors mb-8 group'
        >
          <FiChevronLeft className='h-5 w-5 transition-transform group-hover:-translate-x-0.5' />
          <span>{label('Back to Cart', 'কার্টে ফিরে যান')}</span>
        </Link>

        <div className='max-w-lg mx-auto'>
          <MobileAuthFlow
            onSuccess={handleAuthSuccess}
            heading={label('Sign in to checkout', 'চেকআউট করতে সাইন ইন করুন')}
            subheading={label(
              'Enter your mobile number to continue with your shop order.',
              'শপ অর্ডার চালিয়ে যেতে আপনার মোবাইল নম্বর দিন।',
            )}
            signUpMethod='shop_checkout_inline'
            locale={bn ? 'bn' : 'en'}
          />
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className='min-h-screen flex items-center justify-center bg-zinc-50'>
        <div className='flex flex-col items-center gap-4'>
          <div className='h-12 w-12 border-4 border-[#E61C24] border-t-transparent rounded-full animate-spin' />
          <p className='text-base font-bold text-zinc-600'>
            {label('Redirecting to cart...', 'কার্টে নিয়ে যাওয়া হচ্ছে...')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className='container mx-auto px-6 pt-28 pb-16'>
      <Link
        href='/shop/cart'
        className='inline-flex items-center gap-2 text-base font-bold text-zinc-500 hover:text-zinc-900 transition-colors mb-8 group'
      >
        <FiChevronLeft className='h-5 w-5 transition-transform group-hover:-translate-x-0.5' />
        <span>{label('Back to Cart', 'কার্টে ফিরে যান')}</span>
      </Link>

      <div className='grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start'>
        <div className='lg:col-span-7 order-2 lg:order-1'>
          <form
            onSubmit={handlePlaceOrder}
            className='bg-white border border-zinc-200 rounded-lg p-6 sm:p-8 space-y-5'
          >
            <div>
              <h2 className='text-xl font-bold text-zinc-800'>
                {needsShipping
                  ? label('Shipping Details', 'ডেলিভারির তথ্য')
                  : label('Your Details', 'আপনার তথ্য')}
              </h2>
              <p className='text-base font-semibold text-zinc-500 mt-1'>
                {label('Checkout as', 'যে নামে চেকআউট করছেন:')} {user.name}
              </p>
            </div>

            {orderError && (
              <div className='p-3.5 bg-rose-50 border border-rose-100 rounded-lg text-rose-700 font-semibold text-base'>
                {orderError}
              </div>
            )}

            <div className='space-y-1.5'>
              <label className='text-base font-bold text-zinc-700'>
                {label('Full Name', 'পুরো নাম')}
              </label>
              <div className='relative'>
                <span className='absolute inset-y-0 left-0 pl-3.5 flex items-center text-zinc-400'>
                  <FiUser className='h-5 w-5' />
                </span>
                <input
                  type='text'
                  required
                  value={shippingName}
                  onChange={(e) => setShippingName(e.target.value)}
                  className='w-full pl-11 pr-4 py-3 rounded-lg border border-zinc-200 focus:border-[#E61C24] focus:ring-3 focus:ring-[#E61C24]/10 outline-none text-base font-semibold text-zinc-800 bg-white'
                />
              </div>
            </div>

            <div className='space-y-1.5'>
              <label className='text-base font-bold text-zinc-700'>
                {label('Phone Number', 'ফোন নম্বর')}
              </label>
              <div className='relative'>
                <span className='absolute inset-y-0 left-0 pl-3.5 flex items-center text-zinc-400'>
                  <FiPhone className='h-5 w-5' />
                </span>
                <input
                  type='text'
                  required
                  value={shippingPhone}
                  onChange={(e) => setShippingPhone(e.target.value)}
                  className='w-full pl-11 pr-4 py-3 rounded-lg border border-zinc-200 focus:border-[#E61C24] focus:ring-3 focus:ring-[#E61C24]/10 outline-none text-base font-semibold text-zinc-800 bg-white'
                />
              </div>
            </div>

            {needsShipping && (
              <fieldset className='space-y-5 border-t border-slate-100 pt-6'>
                <legend className='flex items-center gap-2 pt-4 text-lg font-bold text-slate-800'>
                  {label('Delivery address', 'ডেলিভারি ঠিকানা')}
                </legend>
                <p className='text-base text-slate-500'>
                  {label(
                    'Delivery within Bangladesh. Enter the address where you would like to receive your order.',
                    'বাংলাদেশের ভেতরে ডেলিভারি। যে ঠিকানায় অর্ডার পেতে চান সেটি লিখুন।',
                  )}
                </p>
                <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                  {(
                    [
                      [
                        'street',
                        label(
                          'House / flat and street',
                          'বাসা / ফ্ল্যাট ও রাস্তা',
                        ),
                        label(
                          'House 12, Flat 3B, Road 5',
                          'বাসা ১২, ফ্ল্যাট ৩বি, রোড ৫',
                        ),
                        'address-line1',
                      ],
                      [
                        'area',
                        label('Area / neighbourhood', 'এলাকা'),
                        label('Dhanmondi', 'ধানমন্ডি'),
                        'address-line2',
                      ],
                      [
                        'city',
                        label('City / town / upazila', 'শহর / থানা / উপজেলা'),
                        label('Dhaka', 'ঢাকা'),
                        'address-level3',
                      ],
                      [
                        'district',
                        label('District', 'জেলা'),
                        label('Dhaka', 'ঢাকা'),
                        'address-level2',
                      ],
                    ] as const
                  ).map(([field, title, placeholder, autoComplete]) => (
                    <label
                      key={field}
                      className={`grid gap-2 text-base font-semibold text-slate-700 ${field === 'street' ? 'sm:col-span-2' : ''}`}
                    >
                      {title}{' '}
                      <span className='sr-only'>
                        {label('(required)', '(আবশ্যক)')}
                      </span>
                      <input
                        required
                        maxLength={250}
                        autoComplete={autoComplete}
                        placeholder={placeholder}
                        value={deliveryAddress[field]}
                        onChange={(event) =>
                          setDeliveryAddress((current) => ({
                            ...current,
                            [field]: event.target.value,
                          }))
                        }
                        className='w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-800 outline-none transition-colors focus:border-[#E61C24]/70 focus:ring-2 focus:ring-[#E61C24]/10'
                      />
                    </label>
                  ))}
                  <label className='grid gap-2 text-base font-semibold text-slate-700'>
                    {label('Division', 'বিভাগ')}
                    <select
                      required
                      autoComplete='address-level1'
                      value={deliveryAddress.division}
                      onChange={(event) =>
                        setDeliveryAddress((current) => ({
                          ...current,
                          division: event.target.value,
                        }))
                      }
                      className='w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-800 outline-none focus:border-[#E61C24]/70 focus:ring-2 focus:ring-[#E61C24]/10'
                    >
                      <option value=''>
                        {label('Select division', 'বিভাগ বেছে নিন')}
                      </option>
                      {bangladeshDivisions.map((division) => (
                        <option key={division} value={division}>
                          {bn ? DIVISION_BN[division] || division : division}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className='grid gap-2 text-base font-semibold text-slate-700'>
                    {label('Postal code (optional)', 'পোস্ট কোড (ঐচ্ছিক)')}
                    <input
                      inputMode='numeric'
                      autoComplete='postal-code'
                      maxLength={4}
                      pattern='[0-9০-৯]{4}'
                      placeholder='1209'
                      value={deliveryAddress.postalCode}
                      onChange={(event) =>
                        setDeliveryAddress((current) => ({
                          ...current,
                          postalCode: event.target.value,
                        }))
                      }
                      className='w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-800 outline-none focus:border-[#E61C24]/70 focus:ring-2 focus:ring-[#E61C24]/10'
                    />
                  </label>
                  <label className='grid gap-2 text-base font-semibold text-slate-700 sm:col-span-2'>
                    {label(
                      'Nearby landmark (optional)',
                      'কাছাকাছি পরিচিত জায়গা (ঐচ্ছিক)',
                    )}
                    <input
                      maxLength={250}
                      placeholder={label(
                        'Near a school, mosque or familiar building',
                        'স্কুল, মসজিদ বা পরিচিত কোনো ভবনের কাছে',
                      )}
                      value={deliveryAddress.landmark}
                      onChange={(event) =>
                        setDeliveryAddress((current) => ({
                          ...current,
                          landmark: event.target.value,
                        }))
                      }
                      className='w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-800 outline-none focus:border-[#E61C24]/70 focus:ring-2 focus:ring-[#E61C24]/10'
                    />
                  </label>
                </div>
                <label className='grid gap-2 text-base font-semibold text-slate-700'>
                  {label(
                    'Delivery message (optional)',
                    'ডেলিভারি বার্তা (ঐচ্ছিক)',
                  )}
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={deliveryMessage}
                    onChange={(event) => setDeliveryMessage(event.target.value)}
                    placeholder={label(
                      'Add any instructions that would help with delivery',
                      'ডেলিভারিতে সাহায্য করবে এমন কোনো নির্দেশনা থাকলে লিখুন',
                    )}
                    className='w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-800 outline-none focus:border-[#E61C24]/70 focus:ring-2 focus:ring-[#E61C24]/10'
                  />
                </label>
              </fieldset>
            )}

            <label className='flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-base font-semibold text-slate-700 cursor-pointer select-none'>
              <input
                type='checkbox'
                checked={acceptedRefundPolicy}
                onChange={(event) => {
                  setAcceptedRefundPolicy(event.target.checked);
                  if (event.target.checked) setOrderError(null);
                }}
                className='h-5 w-5 shrink-0 accent-[#E61C24] cursor-pointer'
              />
              <span>
                {bn ? (
                  <>
                    আমি{' '}
                    <Link
                      href='/refund-policy'
                      target='_blank'
                      rel='noopener noreferrer'
                      className='text-[#E61C24] underline underline-offset-2 hover:text-[#c5141b]'
                    >
                      রিটার্ন ও রিফান্ড পলিসি
                    </Link>{' '}
                    পড়েছি এবং এতে সম্মত আছি।
                  </>
                ) : (
                  <>
                    I have read and agree to the{' '}
                    <Link
                      href='/en/refund-policy'
                      target='_blank'
                      rel='noopener noreferrer'
                      className='text-[#E61C24] underline underline-offset-2 hover:text-[#c5141b]'
                    >
                      Return &amp; Refund Policy
                    </Link>
                    .
                  </>
                )}
              </span>
            </label>

            <button
              type='submit'
              disabled={placingOrder || !acceptedRefundPolicy}
              className='w-full flex items-center justify-center gap-2 py-3.5 rounded-lg bg-[#E61C24] hover:bg-[#c5141b] text-white font-bold text-base shadow-lg shadow-[#E61C24]/15 transition-all duration-300 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed'
            >
              {placingOrder ? (
                <>
                  <div className='h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin' />
                  {label('Processing...', 'প্রক্রিয়া চলছে...')}
                </>
              ) : (
                <>
                  <FiShoppingBag className='h-5 w-5' />
                  {bn
                    ? `${money(totalPrice)} পরিশোধ করে অর্ডার করুন`
                    : `Pay ${money(totalPrice)} & Place Order`}
                </>
              )}
            </button>
          </form>
        </div>

        <div className='lg:col-span-5 order-1 lg:order-2'>
          <div className='bg-white border border-zinc-200 rounded-lg p-6 space-y-4 sticky top-24'>
            <h3 className='text-xl font-bold text-zinc-800 border-b border-zinc-100 pb-4'>
              {label('Order Summary', 'অর্ডারের সারাংশ')}
            </h3>

            <div className='space-y-4 max-h-96 overflow-y-auto'>
              {items.map((item) => (
                <div key={item.productId} className='flex items-center gap-4'>
                  <div className='h-16 w-14 rounded-lg overflow-hidden bg-zinc-50 border border-zinc-200 shrink-0 flex items-center justify-center'>
                    {item.thumbnail ? (
                      <Image
                        src={item.thumbnail}
                        alt={item.title}
                        className='w-full h-full object-cover'
                        width={56}
                        height={64}
                      />
                    ) : (
                      <FiBookOpen className='h-5 w-5 text-zinc-300' />
                    )}
                  </div>
                  <div className='flex-1 min-w-0'>
                    <p className='font-bold text-zinc-800 line-clamp-2'>
                      {item.title}
                    </p>
                    <p className='text-base font-semibold text-zinc-500'>
                      {item.digital
                        ? `${label('eBook', 'ই-বুক')} · ${money(item.price)}`
                        : `${label('Qty', 'পরিমাণ')} ${bn ? item.quantity.toLocaleString('bn-BD') : item.quantity} · ${money(item.price * item.quantity)}`}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className='border-t border-zinc-100 pt-4 flex items-center justify-between'>
              <span className='text-lg font-bold text-zinc-800'>
                {label('Total', 'মোট')}
              </span>
              <span className='text-2xl font-bold text-[#E61C24]'>
                {money(totalPrice)}
              </span>
            </div>

            <div className='flex items-center gap-2 text-base font-semibold text-zinc-500'>
              <FiCheckCircle className='h-4 w-4 text-emerald-500' />
              <span>
                {label(
                  'Secure payment powered by EPS',
                  'EPS-এর মাধ্যমে নিরাপদ পেমেন্ট',
                )}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
