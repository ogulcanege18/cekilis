import { useCallback, useEffect, useRef, useState } from 'react';
import { Header } from './components/Header';
import { LoginHero } from './components/LoginHero';
import { SecretRevealView } from './components/SecretRevealView';
import { CountdownStrip } from './components/CountdownStrip';
import { RulesSection } from './components/RulesSection';
import { ParticipantRoster } from './components/ParticipantRoster';
import { AdminPanel } from './components/AdminPanel';
import type { AuthenticatedUser, DrawOverview } from './types';

function checkIsAdminRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.replace(/\/+$/, '');
  const hash = window.location.hash.toLowerCase();
  return path === '/admin' || hash === '#admin' || hash === '#/admin';
}

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => checkIsAdminRoute());
  const [overview, setOverview] = useState<DrawOverview | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  // Keep auth token strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);

  const usernameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleRouteChange = () => {
      setIsAdminRoute(checkIsAdminRoute());
    };
    window.addEventListener('popstate', handleRouteChange);
    window.addEventListener('hashchange', handleRouteChange);
    return () => {
      window.removeEventListener('popstate', handleRouteChange);
      window.removeEventListener('hashchange', handleRouteChange);
    };
  }, []);

  const fetchOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/overview');
      if (!res.ok) {
        throw new Error('Çekiliş bilgileri alınamadı.');
      }
      const data = (await res.json()) as DrawOverview;
      setOverview(data);
      setOverviewError(null);
    } catch {
      setOverviewError('Çekiliş bilgileri yüklenirken bir sorun oluştu.');
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  function handleBackToPublic() {
    window.history.pushState({}, '', '/');
    setIsAdminRoute(false);
    void fetchOverview();
  }

  if (isAdminRoute) {
    return (
      <AdminPanel
        onBackToPublic={handleBackToPublic}
        onDrawUpdated={() => void fetchOverview()}
      />
    );
  }

  function handleLoginSuccess(newToken: string, user: AuthenticatedUser) {
    setToken(newToken);
    setCurrentUser(user);
    void fetchOverview();
  }

  function handleUserUpdated(updated: AuthenticatedUser) {
    setCurrentUser(updated);
    void fetchOverview();
  }

  function handleLogout() {
    setToken(null);
    setCurrentUser(null);
  }

  function handleHeaderAction() {
    if (currentUser) {
      handleLogout();
      return;
    }
    usernameInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => {
      usernameInputRef.current?.focus();
    }, 200);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FBF9F5] text-[#1C1917]">
      <Header
        isAuthenticated={Boolean(currentUser)}
        onPrimaryAction={handleHeaderAction}
      />

      <main className="flex-1">
        {currentUser && token ? (
          <SecretRevealView
            user={currentUser}
            token={token}
            onUserUpdated={handleUserUpdated}
            onLogout={handleLogout}
          />
        ) : (
          <LoginHero
            usernameInputRef={usernameInputRef}
            onLoginSuccess={handleLoginSuccess}
          />
        )}

        {loadingOverview ? (
          <section className="border-y border-[#E3DDD2] bg-[#F3EFE6]/60">
            <div className="mx-auto max-w-6xl px-6 py-8 text-sm text-[#57534E]">
              Çekiliş bilgileri yükleniyor...
            </div>
          </section>
        ) : overviewError || !overview ? (
          <section className="border-y border-[#E3DDD2] bg-[#F3EFE6]/60">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-6 text-sm text-[#881337]">
              <span>{overviewError || 'Çekiliş verisi bulunamadı.'}</span>
              <button
                type="button"
                onClick={() => void fetchOverview()}
                className="rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-4 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#EFEAE0] whitespace-nowrap"
              >
                Tekrar Dene
              </button>
            </div>
          </section>
        ) : (
          <>
            <CountdownStrip
              eventDateIso={overview.eventDateIso}
              eventDateText={overview.eventDateText}
              totalCount={overview.totalCount}
              revealedCount={overview.revealedCount}
            />
            <RulesSection />
            <ParticipantRoster
              participants={overview.participants}
              currentUserId={currentUser?.id}
            />
          </>
        )}
      </main>

      <footer className="border-t border-[#E3DDD2] bg-[#F3EFE6]/50">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-6 text-xs text-[#57534E] sm:flex-row sm:items-center sm:justify-between">
          <span className="font-serif text-base font-medium text-[#1C1917]">
            Yılbaşı Hediye Çekilişi 2026
          </span>
          <span>12 Katılımcı · Hediyeler 15 Aralık Salı günü verilecek</span>
        </div>
      </footer>
    </div>
  );
}
