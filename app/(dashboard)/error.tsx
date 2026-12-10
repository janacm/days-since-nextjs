'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';

export default function Error({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="p-4 md:p-6">
      <div className="max-w-md space-y-4">
        <h1 className="font-semibold text-lg md:text-2xl">
          Unable to load dashboard
        </h1>
        <p className="text-sm text-muted-foreground">
          An unexpected error occurred while loading your events.
        </p>
        {error.digest && (
          <p className="text-xs font-mono text-muted-foreground">
            Error ID: {error.digest}
          </p>
        )}
        <Button onClick={() => reset()}>Try again</Button>
      </div>
    </main>
  );
}
