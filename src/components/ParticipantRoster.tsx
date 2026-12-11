import { Check, Clock } from 'lucide-react';
import type { PublicParticipant } from '../types';

interface ParticipantRosterProps {
  participants: PublicParticipant[];
  currentUserId?: string;
}

export function ParticipantRoster({ participants, currentUserId }: ParticipantRosterProps) {
  return (
    <section id="katilimcilar" className="mx-auto max-w-6xl px-6 py-16">
      <div className="flex flex-col gap-2 border-b border-[#E3DDD2] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-serif text-3xl font-semibold text-[#1C1917]">
            Katılımcı Listesi
          </h2>
          <p className="mt-1.5 text-sm text-[#57534E]">
            Çekilişe katılan 12 kişi ve zarf açma durumları. Kimin kime çıktığı tamamen gizli tutulur.
          </p>
        </div>
        <p className="font-mono text-xs text-[#57534E] tabular-nums">
          Toplam {participants.length} kişi
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-x-10 gap-y-0 md:grid-cols-2 lg:grid-cols-3">
        {participants.map((person, index) => {
          const isMe = person.id === currentUserId;
          return (
            <div
              key={person.id}
              className="flex items-center justify-between gap-4 border-b border-[#E3DDD2] py-4"
            >
              <div className="flex items-baseline gap-3 min-w-0">
                <span className="font-mono text-xs text-[#78716C] tabular-nums shrink-0">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="truncate text-[15px] font-medium text-[#1C1917]">
                  {person.fullName}
                  {isMe && (
                    <span className="ml-2 text-xs font-normal text-[#14532D]">(Sen)</span>
                  )}
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-xs shrink-0 whitespace-nowrap">
                {person.hasRevealed ? (
                  <span className="inline-flex items-center gap-1 font-medium text-[#14532D]">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Zarfını açtı
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[#78716C]">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    Bekleniyor
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
