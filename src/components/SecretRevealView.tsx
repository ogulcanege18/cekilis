import { useState } from 'react';
import type { FormEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AlertCircle, Check, Eye, EyeOff, Gift, Lock, MailOpen } from 'lucide-react';
import type { AuthenticatedUser } from '../types';

interface SecretRevealViewProps {
  user: AuthenticatedUser;
  token: string;
  onUserUpdated: (updated: AuthenticatedUser) => void;
  onLogout: () => void;
}

const ENVELOPE_IMAGE_SRC = '/src/assets/images/wax_seal_envelope_1796997870797.jpg';

export function SecretRevealView({
  user,
  token,
  onUserUpdated,
  onLogout,
}: SecretRevealViewProps) {
  const prefersReducedMotion = useReducedMotion();
  const [isVisibleOnScreen, setIsVisibleOnScreen] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const [revealError, setRevealError] = useState<string | null>(null);
  const [envelopeImgError, setEnvelopeImgError] = useState(false);

  const [noteDraft, setNoteDraft] = useState(user.myNote);
  const [savingNote, setSavingNote] = useState(false);
  const [noteSaved, setNoteSaved] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);

  async function handleRevealToggle() {
    setRevealError(null);
    if (isVisibleOnScreen) {
      setIsVisibleOnScreen(false);
      return;
    }

    if (!user.hasRevealed) {
      setRevealing(true);
      try {
        const res = await fetch('/api/me/reveal', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        const data = (await res.json()) as { user?: AuthenticatedUser; error?: string };
        if (!res.ok || !data.user) {
          setRevealError(data.error || 'Eşleşme açılırken bir hata oluştu.');
          return;
        }
        onUserUpdated(data.user);
      } catch {
        setRevealError('Bağlantı hatası. Lütfen tekrar deneyin.');
        return;
      } finally {
        setRevealing(false);
      }
    }

    setIsVisibleOnScreen(true);
  }

  async function handleSaveNote(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setNoteError(null);
    setNoteSaved(false);
    setSavingNote(true);

    try {
      const res = await fetch('/api/me/note', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ note: noteDraft }),
      });
      const data = (await res.json()) as { user?: AuthenticatedUser; error?: string };
      if (!res.ok || !data.user) {
        setNoteError(data.error || 'Not kaydedilemedi.');
        return;
      }
      onUserUpdated(data.user);
      setNoteDraft(data.user.myNote);
      setNoteSaved(true);
    } catch {
      setNoteError('Bağlantı hatası. Not kaydedilemedi.');
    } finally {
      setSavingNote(false);
    }
  }

  return (
    <section id="top" className="mx-auto max-w-6xl px-6 py-12 lg:py-16">
      <div className="flex flex-col gap-4 border-b border-[#E3DDD2] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#57534E]">
            <span>Hoş geldin</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[#1C1917]">{user.username}</span>
            <span aria-hidden="true">·</span>
            <span>Teslim: 15 Aralık Salı</span>
          </div>
          <h1 className="mt-2 font-serif text-[clamp(2rem,3.5vw,3.25rem)] font-semibold leading-tight text-[#1C1917]">
            {user.fullName}
          </h1>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="self-start rounded-lg border border-[#D6CEBE] px-4 py-2 text-sm font-medium text-[#1C1917] transition-colors duration-150 hover:bg-[#EFEAE0] sm:self-auto whitespace-nowrap shrink-0"
        >
          Oturumu Kapat
        </button>
      </div>

      <div className="mt-10 grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Dominant Focal Anchor: Secret Envelope / Revealed Match */}
        <div className="lg:col-span-7">
          {!isVisibleOnScreen ? (
            <div className="flex h-full flex-col overflow-hidden rounded-xl border border-[#E3DDD2] bg-[#F3EFE6]/70">
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#EBE6DF]">
                {envelopeImgError ? (
                  <div className="flex h-full flex-col items-center justify-center bg-[#EBE6DF] p-8 text-[#57534E]">
                    <Gift className="h-12 w-12 text-[#881337]" aria-hidden="true" />
                    <p className="mt-3 font-serif text-xl text-[#1C1917]">Mühürlü Çekiliş Zarfın</p>
                  </div>
                ) : (
                  <img
                    src={ENVELOPE_IMAGE_SRC}
                    alt="Çam dalı motifli kırmızı balmumu mühürlü yılbaşı davet zarfı"
                    referrerPolicy="no-referrer"
                    onError={() => setEnvelopeImgError(true)}
                    className="h-full w-full object-cover"
                  />
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
                <div className="absolute bottom-4 left-6 right-6 flex items-center justify-between text-xs font-medium text-[#FBF9F5]">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    Ekran gizliliği aktif
                  </span>
                  <span>
                    {user.hasRevealed ? 'Daha önce görüntülendi' : 'Henüz açılmadı'}
                  </span>
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-6 sm:p-8">
                <div>
                  <h2 className="font-serif text-3xl font-semibold text-[#1C1917]">
                    Hediye Alacağın Kişiyi Gör
                  </h2>
                  <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#44403C]">
                    Etrafında kimsenin ekranına bakmadığından emin olduğunda aşağıdaki düğmeye bas.
                    İstediğin zaman ismi tekrar ekrandan gizleyebilirsin.
                  </p>
                </div>

                {revealError && (
                  <div
                    role="alert"
                    className="mt-4 flex items-start gap-2 rounded-lg border border-[#881337]/25 bg-[#881337]/5 px-3.5 py-2.5 text-sm text-[#881337]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{revealError}</span>
                  </div>
                )}

                <div className="mt-6">
                  <button
                    type="button"
                    onClick={handleRevealToggle}
                    disabled={revealing}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#881337] px-6 py-3 text-sm font-medium text-[#FBF9F5] transition-colors duration-150 hover:bg-[#6E0E2B] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#881337] whitespace-nowrap"
                  >
                    <MailOpen className="h-4 w-4" aria-hidden="true" />
                    {revealing ? 'Zarf açılıyor...' : 'Zarfı Aç ve İsmi Göster'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="flex h-full flex-col justify-between rounded-xl border border-[#14532D]/30 bg-[#14532D] p-6 text-[#FBF9F5] sm:p-10"
            >
              <div>
                <div className="flex items-center justify-between gap-4 border-b border-[#FBF9F5]/20 pb-4">
                  <span className="text-xs font-medium tracking-wide text-[#D6CEBE]">
                    15 Aralık Salı · Hediye Eşleşmen
                  </span>
                  <button
                    type="button"
                    onClick={handleRevealToggle}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#FBF9F5]/30 px-3 py-1.5 text-xs font-medium text-[#FBF9F5] transition-colors hover:bg-[#FBF9F5]/10 whitespace-nowrap"
                  >
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    Ekrandan Gizle
                  </button>
                </div>

                <p className="mt-8 text-sm text-[#D6CEBE]">
                  Bu yılbaşı hediye alacağın kişi:
                </p>
                <h2 className="mt-2 font-serif text-[clamp(2.5rem,4.5vw,3.75rem)] font-semibold leading-tight text-[#FBF9F5]">
                  {user.assignment.recipientName}
                </h2>

                <div className="mt-8 border-t border-[#FBF9F5]/20 pt-6">
                  <p className="text-xs font-medium text-[#D6CEBE]">
                    {user.assignment.recipientName} için hediye ipucu
                  </p>
                  {user.assignment.recipientNote ? (
                    <p className="mt-2 text-base leading-relaxed text-[#FBF9F5]">
                      “{user.assignment.recipientNote}”
                    </p>
                  ) : (
                    <p className="mt-2 text-sm text-[#D6CEBE]">
                      Henüz bir hediye ipucu bırakmamış. Daha sonra tekrar kontrol edebilirsin.
                    </p>
                  )}
                </div>
              </div>

              <p className="mt-8 text-xs text-[#D6CEBE]">
                Bu bilgi yalnızca senin hesabında görünür; diğer katılımcılar göremez.
              </p>
            </motion.div>
          )}
        </div>

        {/* Secondary Column: Leave a Gift Hint for Your Own Secret Santa */}
        <div className="lg:col-span-5">
          <form
            onSubmit={handleSaveNote}
            className="flex h-full flex-col justify-between rounded-xl border border-[#E3DDD2] bg-[#F3EFE6]/70 p-6 sm:p-8"
          >
            <div>
              <div className="flex items-center justify-between gap-2 border-b border-[#E3DDD2] pb-4">
                <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                  Hediye Tercih Notun
                </h2>
                <Eye className="h-4 w-4 text-[#57534E]" aria-hidden="true" />
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[#44403C]">
                Sana hediye alacak kişiye küçük bir ipucu bırakabilirsin (sevdiğin renkler, kahve,
                kitap türü vb.). Bu notu yalnızca seni çeken kişi kendi ekranında görür.
              </p>

              <div className="mt-5">
                <label htmlFor="gift-note" className="block text-sm font-medium text-[#1C1917]">
                  İpucun (İsteğe Bağlı)
                </label>
                <textarea
                  id="gift-note"
                  rows={4}
                  maxLength={280}
                  value={noteDraft}
                  onChange={(e) => {
                    setNoteDraft(e.target.value);
                    setNoteSaved(false);
                  }}
                  placeholder="Ör. Filtre kahve, koyu yeşil tonları veya polisiye romanları çok severim."
                  className="mt-1.5 w-full resize-none rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] p-3.5 text-sm leading-relaxed text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/20"
                />
                <div className="mt-1.5 flex items-center justify-between text-xs text-[#78716C]">
                  <span>En fazla 280 karakter</span>
                  <span className="font-mono tabular-nums">{noteDraft.length} / 280</span>
                </div>
              </div>
            </div>

            <div className="mt-6 space-y-3">
              {noteError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-[#881337]/25 bg-[#881337]/5 px-3 py-2 text-sm text-[#881337]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{noteError}</span>
                </div>
              )}

              {noteSaved && (
                <div
                  role="status"
                  className="flex items-center gap-2 text-sm font-medium text-[#14532D]"
                >
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Hediye tercih notun kaydedildi.</span>
                </div>
              )}

              <button
                type="submit"
                disabled={savingNote}
                className="w-full rounded-lg bg-[#14532D] px-6 py-2.5 text-sm font-medium text-[#FBF9F5] transition-colors duration-150 hover:bg-[#0F3F22] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14532D] whitespace-nowrap"
              >
                {savingNote ? 'Kaydediliyor...' : 'Notu Kaydet'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
