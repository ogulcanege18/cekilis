import { useState } from 'react';
import type { FormEvent, RefObject } from 'react';
import { AlertCircle, Eye, EyeOff, Gift, Lock } from 'lucide-react';

interface LoginHeroProps {
  usernameInputRef: RefObject<HTMLInputElement | null>;
  onLoginSuccess: (token: string, user: import('../types').AuthenticatedUser) => void;
}

const HERO_IMAGE_SRC = '/src/assets/images/gift_exchange_hero_1796997871219.jpg';

export function LoginHero({ usernameInputRef, onLoginSuccess }: LoginHeroProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const trimmedUser = username.trim();
    const trimmedPass = password.trim();
    if (!trimmedUser || !trimmedPass) {
      setError('Lütfen kullanıcı adınızı ve şifrenizi girin.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: trimmedUser, password: trimmedPass }),
      });

      const data = (await response.json()) as {
        token?: string;
        user?: import('../types').AuthenticatedUser;
        error?: string;
      };

      if (!response.ok || !data.token || !data.user) {
        setError(data.error || 'Giriş yapılamadı. Bilgilerinizi kontrol edin.');
        return;
      }

      onLoginSuccess(data.token, data.user);
    } catch {
      setError('Sunucuya bağlanılamadı. Lütfen tekrar deneyin.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="top" className="mx-auto max-w-6xl px-6 py-12 lg:py-16">
      <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="flex flex-col justify-between lg:col-span-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#57534E]">
              <span>15 Aralık Salı</span>
              <span aria-hidden="true">·</span>
              <span>12 Katılımcı</span>
              <span aria-hidden="true">·</span>
              <span>Gizli Eşleştirme</span>
            </div>

            <h1 className="mt-4 font-serif text-[clamp(2.25rem,4vw,3.75rem)] font-semibold leading-[1.08] tracking-tight text-[#1C1917]">
              Yeni Yıl Hediye Çekilişi
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#44403C]">
              Herkes yalnızca kendi kullanıcı adı ve şifresiyle giriş yaparak kime hediye alacağını
              gizlice öğrenir. Kimse kendi adını çekmez; hediyeler 15 Aralık Salı günü buluşmada
              teslim edilir.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="mt-8 rounded-xl border border-[#E3DDD2] bg-[#F3EFE6]/70 p-6 sm:p-8"
          >
            <div className="flex items-center justify-between gap-4 border-b border-[#E3DDD2] pb-4">
              <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                Katılımcı Girişi
              </h2>
              <span className="inline-flex items-center gap-1.5 text-xs text-[#57534E]">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Kişiye özel oturum
              </span>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="login-username"
                  className="block text-sm font-medium text-[#1C1917]"
                >
                  Kullanıcı Adı
                </label>
                <input
                  ref={usernameInputRef}
                  id="login-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ör. ogulcan.toylak"
                  className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 font-mono text-sm text-[#1C1917] placeholder:font-sans placeholder:text-[#A8A29E] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/20"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-sm font-medium text-[#1C1917]"
                >
                  Şifre
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Size iletilen şifre"
                    className="w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] py-2.5 pl-3.5 pr-11 font-mono text-sm text-[#1C1917] placeholder:font-sans placeholder:text-[#A8A29E] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-[#57534E] hover:text-[#1C1917] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#14532D]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-[#881337]/25 bg-[#881337]/5 px-3.5 py-2.5 text-sm text-[#881337]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#14532D] px-6 py-3 text-sm font-medium text-[#FBF9F5] transition-colors duration-150 hover:bg-[#0F3F22] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14532D] whitespace-nowrap"
              >
                {submitting ? 'Kontrol ediliyor...' : 'Giriş Yap ve Eşleşmeni Gör'}
              </button>
            </div>
          </form>
        </div>

        <div className="lg:col-span-6">
          <figure className="relative h-full min-h-[320px] overflow-hidden rounded-xl border border-[#E3DDD2] bg-[#1C1917]">
            {imageError ? (
              <div className="flex h-full min-h-[320px] flex-col items-center justify-center bg-gradient-to-br from-[#14532D] to-[#1C1917] p-8 text-center text-[#FBF9F5]">
                <Gift className="h-12 w-12 text-[#D6CEBE]" aria-hidden="true" />
                <p className="mt-4 font-serif text-2xl font-semibold">
                  Yılbaşı Hediye Çekilişi
                </p>
                <p className="mt-1 text-sm text-[#D6CEBE]">15 Aralık Salı · 12 Katılımcı</p>
              </div>
            ) : (
              <img
                src={HERO_IMAGE_SRC}
                alt="Orman yeşili kadife kurdelelerle paketlenmiş yılbaşı hediyeleri, çam dalları ve mum ışığı"
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="h-full w-full object-cover lg:h-full"
              />
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
            <figcaption className="absolute inset-x-0 bottom-0 p-6 sm:p-8 text-[#FBF9F5]">
              <p className="text-xs font-medium text-[#E7E5E4]">
                Hediye Teslim Günü · 15 Aralık 2026, Salı
              </p>
              <p className="mt-1 font-serif text-2xl font-medium leading-snug text-[#FBF9F5]">
                Sürpriz bozulmasın diye eşleşmeler yalnızca kişisel oturumda açılır.
              </p>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
