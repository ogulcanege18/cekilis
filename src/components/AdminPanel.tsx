import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Clock,
  Eye,
  EyeOff,
  Lock,
  Save,
  Shuffle,
} from 'lucide-react';
import type { AdminDrawData, AdminParticipant, AdminStatus } from '../types';

interface AdminPanelProps {
  onBackToPublic: () => void;
  onDrawUpdated: () => void;
}

export function AdminPanel({ onBackToPublic, onDrawUpdated }: AdminPanelProps) {
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);

  // Admin Bearer token kept strictly in React memory
  const [adminToken, setAdminToken] = useState<string | null>(null);

  // Setup / Login form state
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Draw management state
  const [drawData, setDrawData] = useState<AdminDrawData | null>(null);
  const [draftAssignments, setDraftAssignments] = useState<Record<string, string>>({});
  const [autoSwap, setAutoSwap] = useState(true);
  const [resetRevealedOnSave, setResetRevealedOnSave] = useState(false);
  const [loadingDraw, setLoadingDraw] = useState(false);
  const [savingDraw, setSavingDraw] = useState(false);
  const [reshuffling, setReshuffling] = useState(false);
  const [confirmReshuffle, setConfirmReshuffle] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    setLoadingStatus(true);
    setStatusError(null);
    try {
      const res = await fetch('/api/admin/status');
      if (!res.ok) {
        throw new Error('Durum bilgisi alınamadı.');
      }
      const data = (await res.json()) as AdminStatus;
      setStatus(data);
    } catch {
      setStatusError('Yönetici paneli durumu yüklenemedi.');
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const hydrateDraw = useCallback((data: AdminDrawData) => {
    setDrawData(data);
    const map: Record<string, string> = {};
    for (const p of data.participants) {
      map[p.id] = p.assignedRecipientId;
    }
    setDraftAssignments(map);
  }, []);

  const fetchDraw = useCallback(
    async (token: string) => {
      setLoadingDraw(true);
      setActionError(null);
      try {
        const res = await fetch('/api/admin/draw', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await res.json()) as AdminDrawData & { error?: string };
        if (res.status === 401 || res.status === 403) {
          setAdminToken(null);
          setAuthError('Yönetici oturumu sona erdi. Lütfen tekrar giriş yapın.');
          return;
        }
        if (!res.ok || !data.participants) {
          setActionError(data.error || 'Eşleşmeler yüklenemedi.');
          return;
        }
        hydrateDraw(data);
      } catch {
        setActionError('Sunucuya bağlanılamadı.');
      } finally {
        setLoadingDraw(false);
      }
    },
    [hydrateDraw]
  );

  async function handleSetupSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAuthError(null);

    const trimmed = passcode.trim();
    const trimmedConfirm = confirmPasscode.trim();
    if (trimmed.length < 6) {
      setAuthError('Yönetici şifresi en az 6 karakter olmalıdır.');
      return;
    }
    if (trimmed !== trimmedConfirm) {
      setAuthError('Girilen şifreler birbiriyle eşleşmiyor.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: trimmed }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Yönetici şifresi oluşturulamadı.');
        void loadStatus();
        return;
      }
      setPasscode('');
      setConfirmPasscode('');
      setAdminToken(data.token);
      setStatus({ configured: true, mode: 'claimed' });
      void fetchDraw(data.token);
    } catch {
      setAuthError('Sunucuya bağlanılamadı.');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleLoginSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAuthError(null);

    const trimmed = passcode.trim();
    if (!trimmed) {
      setAuthError('Lütfen yönetici şifrenizi girin.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: trimmed }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Giriş yapılamadı.');
        return;
      }
      setPasscode('');
      setAdminToken(data.token);
      void fetchDraw(data.token);
    } catch {
      setAuthError('Sunucuya bağlanılamadı.');
    } finally {
      setAuthSubmitting(false);
    }
  }

  const participants: AdminParticipant[] = drawData?.participants ?? [];

  const participantNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of participants) {
      map.set(p.id, p.fullName);
    }
    return map;
  }, [participants]);

  // Live validation: bijection check + no self-assignment
  const validation = useMemo(() => {
    if (participants.length === 0) {
      return { valid: false, errors: [] as string[], duplicateRecipientIds: new Set<string>() };
    }

    const counts = new Map<string, number>();
    const errors: string[] = [];

    for (const giver of participants) {
      const recId = draftAssignments[giver.id];
      if (!recId) {
        errors.push(`${giver.fullName} için alıcı seçilmedi.`);
        continue;
      }
      if (recId === giver.id) {
        errors.push(`${giver.fullName} kendi adını çekemez.`);
      }
      counts.set(recId, (counts.get(recId) || 0) + 1);
    }

    const duplicateRecipientIds = new Set<string>();
    for (const [recId, count] of counts.entries()) {
      if (count > 1) {
        duplicateRecipientIds.add(recId);
        const name = participantNameById.get(recId) || recId;
        errors.push(`${name} birden fazla kişiye eşleştirilmiş (${count} kez).`);
      }
    }

    for (const p of participants) {
      if (!counts.has(p.id)) {
        errors.push(`${p.fullName} henüz kimseye atanmamış.`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      duplicateRecipientIds,
    };
  }, [participants, draftAssignments, participantNameById]);

  const isDirty = useMemo(() => {
    if (participants.length === 0) return false;
    return participants.some((p) => draftAssignments[p.id] !== p.assignedRecipientId);
  }, [participants, draftAssignments]);

  function handleRecipientChange(giverId: string, newRecipientId: string) {
    setActionError(null);
    setActionSuccess(null);

    setDraftAssignments((prev) => {
      const next = { ...prev };
      const previousRecipientId = prev[giverId];

      if (autoSwap && previousRecipientId && previousRecipientId !== newRecipientId) {
        const conflictGiver = participants.find(
          (p) => p.id !== giverId && prev[p.id] === newRecipientId
        );
        if (conflictGiver && conflictGiver.id !== previousRecipientId) {
          next[conflictGiver.id] = previousRecipientId;
        }
      }

      next[giverId] = newRecipientId;
      return next;
    });
  }

  function handleResetDraft() {
    if (!drawData) return;
    hydrateDraw(drawData);
    setActionError(null);
    setActionSuccess(null);
  }

  async function handleSaveChanges() {
    if (!adminToken || !validation.valid) return;
    setSavingDraw(true);
    setActionError(null);
    setActionSuccess(null);

    try {
      const assignments = participants.map((p) => ({
        giverId: p.id,
        recipientId: draftAssignments[p.id],
      }));

      const res = await fetch('/api/admin/draw', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          assignments,
          resetRevealed: resetRevealedOnSave,
        }),
      });

      const data = (await res.json()) as AdminDrawData & { error?: string };
      if (!res.ok || !data.participants) {
        setActionError(data.error || 'Değişiklikler kaydedilemedi.');
        return;
      }

      hydrateDraw(data);
      setActionSuccess('Tüm eşleşmeler güncellendi ve kaydedildi.');
      onDrawUpdated();
    } catch {
      setActionError('Sunucuya bağlanılamadı.');
    } finally {
      setSavingDraw(false);
    }
  }

  async function handleReshuffle() {
    if (!adminToken) return;
    setReshuffling(true);
    setConfirmReshuffle(false);
    setActionError(null);
    setActionSuccess(null);

    try {
      const res = await fetch('/api/admin/draw/reshuffle', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ resetRevealed: resetRevealedOnSave }),
      });

      const data = (await res.json()) as AdminDrawData & { error?: string };
      if (!res.ok || !data.participants) {
        setActionError(data.error || 'Yeniden eşleştirme başarısız oldu.');
        return;
      }

      hydrateDraw(data);
      setActionSuccess('12 katılımcı için yeni rastgele eşleştirme oluşturuldu.');
      onDrawUpdated();
    } catch {
      setActionError('Sunucuya bağlanılamadı.');
    } finally {
      setReshuffling(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FBF9F5] text-[#1C1917]">
      <header className="sticky top-0 z-30 border-b border-[#E3DDD2] bg-[#FBF9F5]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <span className="font-serif text-2xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0">
            Yönetici Paneli
          </span>

          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={onBackToPublic}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#57534E] hover:text-[#1C1917] whitespace-nowrap"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Çekiliş Sayfasına Dön
            </button>

            {adminToken && (
              <button
                type="button"
                onClick={() => {
                  setAdminToken(null);
                  setDrawData(null);
                  setActionSuccess(null);
                  setActionError(null);
                }}
                className="rounded-lg border border-[#D6CEBE] px-4 py-2 text-sm font-medium text-[#1C1917] hover:bg-[#EFEAE0] whitespace-nowrap"
              >
                Çıkış Yap
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">
        {!adminToken ? (
          <div className="mx-auto max-w-md">
            {loadingStatus ? (
              <p className="text-sm text-[#57534E]">Yönetici durumu kontrol ediliyor...</p>
            ) : statusError || !status ? (
              <div className="rounded-xl border border-[#E3DDD2] bg-[#F3EFE6]/70 p-6">
                <p className="text-sm text-[#881337]">{statusError || 'Bağlantı hatası.'}</p>
                <button
                  type="button"
                  onClick={() => void loadStatus()}
                  className="mt-4 rounded-lg bg-[#14532D] px-4 py-2 text-sm font-medium text-[#FBF9F5]"
                >
                  Tekrar Dene
                </button>
              </div>
            ) : status.mode === 'unclaimed' ? (
              <form
                onSubmit={handleSetupSubmit}
                noValidate
                className="rounded-xl border border-[#E3DDD2] bg-[#F3EFE6]/70 p-6 sm:p-8"
              >
                <div className="flex items-center justify-between gap-3 border-b border-[#E3DDD2] pb-4">
                  <h1 className="font-serif text-2xl font-semibold text-[#1C1917]">
                    Yönetici Şifresi Oluştur
                  </h1>
                  <Lock className="h-4 w-4 text-[#57534E]" aria-hidden="true" />
                </div>

                <p className="mt-4 text-sm leading-relaxed text-[#44403C]">
                  Bu gizli panel yalnızca düzenleyici içindir. İlk girişte kullanacağınız yönetici
                  şifresini belirleyin; bu şifre sunucuda güvenli şekilde saklanır ve tek seferlik
                  kurulumdan sonra kilitlenir.
                </p>

                <div className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="admin-setup-passcode"
                      className="block text-sm font-medium text-[#1C1917]"
                    >
                      Yeni Yönetici Şifresi
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="admin-setup-passcode"
                        type={showPasscode ? 'text' : 'password'}
                        value={passcode}
                        onChange={(e) => setPasscode(e.target.value)}
                        placeholder="En az 6 karakter"
                        autoComplete="new-password"
                        className="w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] py-2.5 pl-3.5 pr-11 text-sm text-[#1C1917] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasscode((prev) => !prev)}
                        aria-label={showPasscode ? 'Şifreyi gizle' : 'Şifreyi göster'}
                        className="absolute inset-y-0 right-0 flex items-center px-3 text-[#57534E] hover:text-[#1C1917]"
                      >
                        {showPasscode ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="admin-setup-confirm"
                      className="block text-sm font-medium text-[#1C1917]"
                    >
                      Şifre Tekrar
                    </label>
                    <input
                      id="admin-setup-confirm"
                      type={showPasscode ? 'text' : 'password'}
                      value={confirmPasscode}
                      onChange={(e) => setConfirmPasscode(e.target.value)}
                      placeholder="Şifreyi tekrar yazın"
                      autoComplete="new-password"
                      className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/20"
                    />
                  </div>

                  {authError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-[#881337]/25 bg-[#881337]/5 px-3.5 py-2.5 text-sm text-[#881337]"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{authError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="w-full rounded-lg bg-[#14532D] px-6 py-3 text-sm font-medium text-[#FBF9F5] transition-colors hover:bg-[#0F3F22] disabled:opacity-60"
                  >
                    {authSubmitting ? 'Kaydediliyor...' : 'Şifreyi Oluştur ve Panele Gir'}
                  </button>
                </div>
              </form>
            ) : (
              <form
                onSubmit={handleLoginSubmit}
                noValidate
                className="rounded-xl border border-[#E3DDD2] bg-[#F3EFE6]/70 p-6 sm:p-8"
              >
                <div className="flex items-center justify-between gap-3 border-b border-[#E3DDD2] pb-4">
                  <h1 className="font-serif text-2xl font-semibold text-[#1C1917]">
                    Yönetici Girişi
                  </h1>
                  <Lock className="h-4 w-4 text-[#57534E]" aria-hidden="true" />
                </div>

                <p className="mt-4 text-sm leading-relaxed text-[#44403C]">
                  Tüm eşleşmeleri görüntülemek ve düzenlemek için yönetici şifrenizi girin.
                </p>

                <div className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="admin-login-passcode"
                      className="block text-sm font-medium text-[#1C1917]"
                    >
                      Yönetici Şifresi
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="admin-login-passcode"
                        type={showPasscode ? 'text' : 'password'}
                        value={passcode}
                        onChange={(e) => setPasscode(e.target.value)}
                        placeholder="Yönetici şifreniz"
                        autoComplete="current-password"
                        className="w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] py-2.5 pl-3.5 pr-11 text-sm text-[#1C1917] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasscode((prev) => !prev)}
                        aria-label={showPasscode ? 'Şifreyi gizle' : 'Şifreyi göster'}
                        className="absolute inset-y-0 right-0 flex items-center px-3 text-[#57534E] hover:text-[#1C1917]"
                      >
                        {showPasscode ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  {authError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-[#881337]/25 bg-[#881337]/5 px-3.5 py-2.5 text-sm text-[#881337]"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{authError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="w-full rounded-lg bg-[#14532D] px-6 py-3 text-sm font-medium text-[#FBF9F5] transition-colors hover:bg-[#0F3F22] disabled:opacity-60"
                  >
                    {authSubmitting ? 'Doğrulanıyor...' : 'Yönetici Paneline Gir'}
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          <div>
            <div className="flex flex-col gap-4 border-b border-[#E3DDD2] pb-6 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#57534E]">
                  <span>Gizli Yönetim Ekranı</span>
                  <span aria-hidden="true">·</span>
                  <span>12 Katılımcı</span>
                  <span aria-hidden="true">·</span>
                  <span>Teslim: {drawData?.eventDateText || '15 Aralık Salı'}</span>
                </div>
                <h1 className="mt-2 font-serif text-4xl font-semibold text-[#1C1917]">
                  Tüm Çekiliş Eşleşmeleri
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {!confirmReshuffle ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReshuffle(true)}
                    disabled={reshuffling || savingDraw}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-4 py-2.5 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#EFEAE0] whitespace-nowrap"
                  >
                    <Shuffle className="h-4 w-4" aria-hidden="true" />
                    Rastgele Yeniden Eşleştir
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleReshuffle()}
                      disabled={reshuffling}
                      className="rounded-lg bg-[#881337] px-4 py-2.5 text-sm font-medium text-[#FBF9F5] hover:bg-[#6E0E2B] whitespace-nowrap"
                    >
                      {reshuffling ? 'Karıştırılıyor...' : 'Yeniden Eşleştirmeyi Onayla'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReshuffle(false)}
                      className="rounded-lg border border-[#D6CEBE] px-3 py-2.5 text-sm font-medium text-[#57534E] hover:bg-[#EFEAE0] whitespace-nowrap"
                    >
                      İptal
                    </button>
                  </div>
                )}

                {isDirty && (
                  <button
                    type="button"
                    onClick={handleResetDraft}
                    disabled={savingDraw}
                    className="rounded-lg border border-[#D6CEBE] px-4 py-2.5 text-sm font-medium text-[#57534E] hover:bg-[#EFEAE0] whitespace-nowrap"
                  >
                    Vazgeç
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void handleSaveChanges()}
                  disabled={!isDirty || !validation.valid || savingDraw}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-medium text-[#FBF9F5] transition-colors hover:bg-[#0F3F22] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  {savingDraw ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
                </button>
              </div>
            </div>

            {/* Editor Options & Live Feedback */}
            <div className="mt-6 flex flex-col gap-4 border-b border-[#E3DDD2] pb-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-6 text-sm text-[#44403C]">
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={autoSwap}
                    onChange={(e) => setAutoSwap(e.target.checked)}
                    className="h-4 w-4 rounded border-[#D6CEBE] accent-[#14532D]"
                  />
                  <span>Otomatik takas (seçim çakışınca diğer kişiyle yer değiştir)</span>
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={resetRevealedOnSave}
                    onChange={(e) => setResetRevealedOnSave(e.target.checked)}
                    className="h-4 w-4 rounded border-[#D6CEBE] accent-[#14532D]"
                  />
                  <span>Kaydederken zarf açıldı durumlarını sıfırla</span>
                </label>
              </div>

              <div className="text-sm font-medium">
                {validation.valid ? (
                  <span className="inline-flex items-center gap-1.5 text-[#14532D]">
                    <Check className="h-4 w-4" aria-hidden="true" />
                    12/12 eşleşme geçerli
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[#881337]">
                    <AlertCircle className="h-4 w-4" aria-hidden="true" />
                    {validation.errors[0]}
                  </span>
                )}
              </div>
            </div>

            {actionError && (
              <div
                role="alert"
                className="mt-6 flex items-start gap-2.5 rounded-lg border border-[#881337]/25 bg-[#881337]/5 px-4 py-3 text-sm text-[#881337]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{actionError}</span>
              </div>
            )}

            {actionSuccess && (
              <div
                role="status"
                className="mt-6 flex items-center gap-2 rounded-lg border border-[#14532D]/25 bg-[#14532D]/5 px-4 py-3 text-sm font-medium text-[#14532D]"
              >
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{actionSuccess}</span>
              </div>
            )}

            {loadingDraw ? (
              <p className="mt-8 text-sm text-[#57534E]">Eşleşmeler yükleniyor...</p>
            ) : (
              <div className="mt-6 overflow-x-auto rounded-xl border border-[#E3DDD2] bg-[#FBF9F5]">
                <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E3DDD2] bg-[#F3EFE6]/70 text-xs font-medium text-[#57534E]">
                      <th className="px-4 py-3.5 font-mono">#</th>
                      <th className="px-4 py-3.5">Hediye Veren</th>
                      <th className="px-4 py-3.5">Hediye Alacağı Kişi</th>
                      <th className="px-4 py-3.5">Zarf Durumu</th>
                      <th className="px-4 py-3.5">Bıraktığı İpucu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3DDD2]">
                    {participants.map((giver, index) => {
                      const currentRecipientId = draftAssignments[giver.id] || '';
                      const isDuplicate = validation.duplicateRecipientIds.has(currentRecipientId);
                      const isModified = currentRecipientId !== giver.assignedRecipientId;

                      return (
                        <tr key={giver.id} className="hover:bg-[#F3EFE6]/40">
                          <td className="px-4 py-3.5 font-mono text-xs text-[#78716C] tabular-nums">
                            {String(index + 1).padStart(2, '0')}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-medium text-[#1C1917]">{giver.fullName}</div>
                            <div className="font-mono text-xs text-[#78716C]">{giver.username}</div>
                          </td>
                          <td className="px-4 py-3.5">
                            <select
                              aria-label={`${giver.fullName} için hediye alacağı kişi`}
                              value={currentRecipientId}
                              onChange={(e) => handleRecipientChange(giver.id, e.target.value)}
                              className={`w-full max-w-xs rounded-lg border px-3 py-2 text-sm text-[#1C1917] focus:outline-none focus:ring-2 ${
                                isDuplicate
                                  ? 'border-[#881337] bg-[#881337]/5 focus:border-[#881337] focus:ring-[#881337]/20'
                                  : isModified
                                  ? 'border-[#14532D] bg-[#14532D]/5 focus:border-[#14532D] focus:ring-[#14532D]/20'
                                  : 'border-[#D6CEBE] bg-[#FBF9F5] focus:border-[#14532D] focus:ring-[#14532D]/20'
                              }`}
                            >
                              {participants
                                .filter((candidate) => candidate.id !== giver.id)
                                .map((candidate) => (
                                  <option key={candidate.id} value={candidate.id}>
                                    {candidate.fullName}
                                  </option>
                                ))}
                            </select>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            {giver.hasRevealed ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#14532D]">
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                Zarfını açtı
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-xs text-[#78716C]">
                                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                                Bekleniyor
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 max-w-xs">
                            {giver.note ? (
                              <span className="line-clamp-2 text-xs text-[#44403C]">
                                {giver.note}
                              </span>
                            ) : (
                              <span className="text-xs text-[#A8A29E]">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
