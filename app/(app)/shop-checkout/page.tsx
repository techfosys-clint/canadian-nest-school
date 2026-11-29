import React from 'react';
import ShopCheckoutFormClient from './ShopCheckoutFormClient';

export const metadata = {
  title: 'Checkout - Canadian Nest School Shop',
  description: 'Complete your shop order checkout.',
};

export default async function ShopCheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const { lang } = await searchParams;
  return (
    <div className='min-h-screen bg-zinc-50/50'>
      <ShopCheckoutFormClient lang={lang} />
    </div>
  );
}
