import { useEffect, useState } from 'react';

interface CountdownStripProps {
  eventDateIso: string;
  eventDateText: string;
  totalCount: number;
  revealedCount: number;
}

interface TimeRemaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPast: boolean;
}

function computeRemaining(targetIso: string): TimeRemaining {
  const targetMs = new Date(targetIso).getTime();
  const diff = targetMs - Date.now();
  if (Number.isNaN(targetMs) || diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, isPast: false };
}

function pad2(val: number): string {
  return String(val).padStart(2, '0');
}

export function CountdownStrip({
  eventDateIso,
  eventDateText,
  totalCount,
  revealedCount,
}: CountdownStripProps) {
  const [remaining, setRemaining] = useState<TimeRemaining>(() => computeRemaining(eventDateIso));

  useEffect(() => {
    setRemaining(computeRemaining(eventDateIso));
    const timer = window.setInterval(() => {
      setRemaining(computeRemaining(eventDateIso));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [eventDateIso]);

  return (
    <section id="takvim" className="border-y border-[#E3DDD2] bg-[#F3EFE6]/60">
      <div className="mx-auto grid max-w-6xl grid-cols-1 divide-y divide-[#E3DDD2] px-6 sm:grid-cols-2 sm:divide-y-0 sm:divide-x lg:grid-cols-4">
        <div className="py-6 sm:pr-6">
          <p className="text-xs font-medium text-[#57534E]">Hediye Teslim Tarihi</p>
          <p className="mt-1.5 font-serif text-2xl font-semibold text-[#1C1917]">
            {eventDateText}
          </p>
        </div>

        <div className="py-6 sm:pl-6 lg:px-6">
          <p className="text-xs font-medium text-[#57534E]">Kalan Süre</p>
          {remaining.isPast ? (
            <p className="mt-1.5 font-serif text-2xl font-semibold text-[#14532D]">
              Hediye Günü Geldi
            </p>
          ) : (
            <p className="mt-1.5 font-mono text-xl font-medium tracking-tight text-[#1C1917] tabular-nums">
              {pad2(remaining.days)}g <span className="text-[#A8A29E]">:</span>{' '}
              {pad2(remaining.hours)}s <span className="text-[#A8A29E]">:</span>{' '}
              {pad2(remaining.minutes)}d <span className="text-[#A8A29E]">:</span>{' '}
              {pad2(remaining.seconds)}sn
            </p>
          )}
        </div>

        <div className="py-6 sm:pr-6 lg:px-6">
          <p className="text-xs font-medium text-[#57534E]">Zarfını Açanlar</p>
          <p className="mt-1.5 font-mono text-xl font-medium text-[#1C1917] tabular-nums">
            {revealedCount} / {totalCount}{' '}
            <span className="font-sans text-sm font-normal text-[#57534E]">katılımcı</span>
          </p>
        </div>

        <div className="py-6 sm:pl-6">
          <p className="text-xs font-medium text-[#57534E]">Eşleşme Kuralı</p>
          <p className="mt-1.5 text-base font-medium text-[#1C1917]">
            Kimse kendini çekmez
          </p>
        </div>
      </div>
    </section>
  );
}
