"use client";

import { SessionProvider } from "next-auth/react";
import { NextIntlClientProvider } from "next-intl";

// Import Arabic messages directly for client-side usage
// In a full setup, these would be passed as props from a server component
import arMessages from "../../messages/ar.json";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <NextIntlClientProvider locale="ar" messages={arMessages}>
        {children}
      </NextIntlClientProvider>
    </SessionProvider>
  );
}
