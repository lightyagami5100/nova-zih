import { useState } from 'react';
import { Toaster } from 'react-hot-toast';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { appWithTranslation } from 'next-i18next';
import type { AppProps } from 'next/app';

import { ErrorBoundary } from '@/components/ErrorBoundary';
import '@/styles/globals.css';

function App({ Component, pageProps }: AppProps<{}>) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <div className="font-sans h-full">
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 3500,
          style: {
            maxWidth: 460,
            borderRadius: '18px',
            background: 'rgba(24, 26, 32, 0.85)',
            color: '#F5F5F7',
            backdropFilter: 'blur(24px)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            boxShadow: '0 16px 40px -12px rgba(0,0,0,0.55)',
            fontSize: '13px',
          },
        }}
      />
      <QueryClientProvider client={queryClient}>
        <ErrorBoundary>
          <Component {...pageProps} />
        </ErrorBoundary>
      </QueryClientProvider>
    </div>
  );
}

export default appWithTranslation(App);
