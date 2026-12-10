import React, { useCallback, useEffect, useState } from 'react';
import { Trash2, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface StudioGuestRow {
  id: string;
  roomCode: string;
  guestName: string;
  status: 'waiting' | 'admitted' | 'muted' | 'removed';
  micMuted: boolean;
  camEnabled: boolean;
  createdAt: string;
}

export const GuestsManagementPage: React.FC = () => {
  const { lang, apiFetch, notify, navigate } = useApp();
  const [guests, setGuests] = useState<StudioGuestRow[]>([]);
  const [guestName, setGuestName] = useState('');

  const loadGuests = useCallback(async () => {
    try {
      const res = await apiFetch<{ guests: StudioGuestRow[] }>('/api/v1/studio/guests');
      setGuests((res.guests || []).filter((g) => g.status !== 'removed'));
    } catch {
      // ignore
    }
  }, [apiFetch]);

  useEffect(() => {
    loadGuests();
  }, [loadGuests]);

  const inviteGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestName.trim()) return;
    try {
      const res = await apiFetch<{ guest: StudioGuestRow }>('/api/v1/studio/guests', {
        method: 'POST',
        body: JSON.stringify({ guestName }),
      });
      setGuests((prev) => [res.guest, ...prev]);
      setGuestName('');
      notify(lang === 'fa' ? 'دعوت‌نامه مهمان و کد اتاق صادر شد.' : 'Guest room invite created.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const patchGuest = async (
    id: string,
    patch: { status?: 'waiting' | 'admitted' | 'muted' | 'removed'; micMuted?: boolean; camEnabled?: boolean }
  ) => {
    const res = await apiFetch<{ guest: StudioGuestRow }>(`/api/v1/studio/guests/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    if (patch.status === 'removed') {
      setGuests((prev) => prev.filter((g) => g.id !== id));
    } else {
      setGuests((prev) => prev.map((g) => (g.id === id ? res.guest : g)));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Users className="w-5 h-5 text-[#22C6A3]" />
            <span>{lang === 'fa' ? 'اتاق انتظار مهمانان (WebRTC Guest Room)' : 'Guest Waiting Room & Stage Control'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {lang === 'fa'
              ? 'ساخت لینک اختصاصی دعوت مهمان، پذیرش به صحنه استودیو، کنترل صدا و تصویر بدون افت کیفیت پخش'
              : 'Create unique guest room links, admit speakers to stage, and control mic/cam state'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/app/studio')}
          className="px-4 py-2 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
        >
          {lang === 'fa' ? 'باز کردن استودیوی پخش زنده' : 'Open Web Studio'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={inviteGuest}
          className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4 h-fit"
        >
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'صدور کد ورود مهمان جدید' : 'Invite Studio Guest'}</h2>
          <input
            type="text"
            required
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            placeholder={lang === 'fa' ? 'نام مهمان یا کارشناس...' : 'Guest display name...'}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
          >
            {lang === 'fa' ? 'ساخت لینک و کد اتاق انتظار' : 'Generate Room Invite'}
          </button>
        </form>

        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'مهمانان اتاق انتظار و صحنه' : 'Waiting Room & Active Guests'}</h2>
          {guests.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              {lang === 'fa' ? 'هنوز مهمانی دعوت نشده است.' : 'No guests invited yet.'}
            </p>
          ) : (
            <div className="space-y-3">
              {guests.map((g) => {
                const joinUrl = `${window.location.origin}/app/studio?guest=${g.roomCode}`;
                return (
                  <div
                    key={g.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-sm">{g.guestName}</div>
                      <div className="font-mono text-slate-500 mt-0.5">
                        Room: {g.roomCode} · Status: {g.status} · Mic: {g.micMuted ? 'Muted' : 'Live'}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(joinUrl);
                          notify(lang === 'fa' ? 'لینک ورود مهمان کپی شد.' : 'Invite link copied.', 'success');
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] font-semibold"
                      >
                        {lang === 'fa' ? 'کپی لینک' : 'Copy Link'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          patchGuest(g.id, { status: g.status === 'admitted' ? 'waiting' : 'admitted' })
                        }
                        className={`px-2.5 py-1.5 rounded-lg border font-semibold ${
                          g.status === 'admitted'
                            ? 'border-[#22C6A3] bg-[#22C6A3]/10 text-[#0D9488] dark:text-[#22C6A3]'
                            : 'border-slate-300 dark:border-[#23334E]'
                        }`}
                      >
                        {g.status === 'admitted'
                          ? lang === 'fa'
                            ? 'روی صحنه'
                            : 'On Stage'
                          : lang === 'fa'
                          ? 'پذیرش به صحنه'
                          : 'Admit'}
                      </button>
                      <button
                        type="button"
                        onClick={() => patchGuest(g.id, { micMuted: !g.micMuted })}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E]"
                      >
                        {g.micMuted ? (lang === 'fa' ? 'وصل صدا' : 'Unmute') : lang === 'fa' ? 'میوت' : 'Mute'}
                      </button>
                      <button
                        type="button"
                        onClick={() => patchGuest(g.id, { status: 'removed' })}
                        className="p-1.5 text-slate-400 hover:text-[#EF4444]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
