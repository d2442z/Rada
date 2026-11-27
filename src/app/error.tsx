"use client";

import { Button } from "@/components/ui";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-xl font-bold text-navy-900">خطایی رخ داد</h1>
      <p className="text-slate-600">متأسفانه مشکلی پیش آمد. لطفاً دوباره تلاش کنید.</p>
      <Button onClick={() => reset()}>تلاش دوباره</Button>
    </div>
  );
}
