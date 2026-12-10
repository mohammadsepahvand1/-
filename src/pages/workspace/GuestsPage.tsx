import React, { useEffect, useState } from 'react';
import { Camera, CameraOff, Copy, ExternalLink, Mic, MicOff, Radio, Trash2, UserCheck, UserPlus, UserX, Video } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDateTime } from '../../utils/formatters';

interface GuestInviteRow {
  id: string;
  roomCode: string;
  guestName: string;
  status: 'waiting' | 'admitted' | 'muted' | 'removed';
  micMuted: boolean;
  camEnabled: boolean;
  createdAt: string;
}

export const GuestsPage: React.FC = () => {
  const { lang, t, user, apiFetch, notify, navigate } = useApp();
  const [guests, setGuests] = useState<GuestInviteRow[]>([]);
  const [guestName, setGuestName] = useState('');

  useEffect(() => {
    apiFetch<{ guests: GuestInviteRow[] }>('/api/v1/studio/guests')
      .then((d) => setGuests(d.guests || []))
      .catch(() => {});
  }, [apiFetch]);

  const inviteGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ guest: GuestInviteRow }>('/api/v1/studio/guests', {
        method: 'POST',
        body: JSON.stringify({ guestName }),
      });
      setGuests((prev) => [res.guest, ...prev]);
      setGuestName('');
      notify(lang === 'fa' ? 'لینک دعوت مهمان صادر شد.' : 'Guest invite created.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const updateGuest = async (id: string, patch: Partial<GuestInviteRow>) => {
    try {
      const res = await apiFetch<{ guest: GuestInviteRow }>(`/api/v1/studio/guests/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setGuests((prev) => prev.map((g) => (g.id === id ? res.guest : g)));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const deleteGuest = async (id: string) => {
    await apiFetch(`/api/v1/studio/guests/${id}`, { method: 'DELETE' });
    setGuests((prev) => prev.filter((g) => g.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <UserPlus className="w-5 h-5 text-[#38BDF8]" />
          <span>{lang === 'fa' ? 'مدیریت اتاق مهمانان استودیو (WebRTC)' : 'Studio Guest Waiting Room'}</span>
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          {user && (
            <button
              type="button"
              onClick={() => navigate(`/watch/${user.username}`)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#38BDF8] text-[#38BDF8] text-xs font-semibold"
            >
              <Radio className="w-4 h-4" />
              <span>{lang === 'fa' ? 'صفحه عمومی کانال' : 'Public Watch Page'}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('/app/studio')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#22C6A3] text-[#0D9488] dark:text-[#22C6A3] text-xs font-semibold"
          >
            <Video className="w-4 h-4" />
            <span>{lang === 'fa' ? 'ورود به استودیو' : 'Open Studio'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={inviteGuest}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4 h-fit"
        >
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'دعوت مهمان جدید به استودیو' : 'Invite Studio Guest'}</h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            {lang === 'fa'
              ? 'برای هر مهمان یک کد اتاق یکتا ساخته می‌شود تا بدون نصب برنامه از طریق مرورگر به پخش زنده شما بپیوندد.'
              : 'Generate a unique guest room invite link for browser-based co-hosts.'}
          </p>
          <input
            type="text"
            required
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            placeholder={lang === 'fa' ? 'نام مهمان (مثلاً دکتر رضایی)' : 'Guest display name'}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold"
          >
            {lang === 'fa' ? 'ساخت لینک دعوت مهمان' : 'Create Guest Invite'}
          </button>
        </form>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'فهرست مهمانان دعوت‌شده' : 'Invited Guests'}</h2>
          {guests.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">{t.common.empty}</p>
          ) : (
            <div className="space-y-2.5">
              {guests.map((g) => (
                <div
                  key={g.id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-sm">{g.guestName}</div>
                    <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                      Room: {g.roomCode} · Status: {g.status} · {formatDateTime(g.createdAt, lang)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(`${window.location.origin}/join/${g.roomCode}`);
                        notify(t.common.copied, 'success');
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-[#23334E] text-slate-600 dark:text-slate-300 hover:text-[#38BDF8] text-[11px]"
                      title="Copy guest green-room link"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{lang === 'fa' ? 'کپی لینک اتاق' : 'Copy Join URL'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/join/${g.roomCode}`)}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] text-[#38BDF8]"
                      title="Open guest room"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateGuest(g.id, { status: 'admitted' })}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] text-[#22C55E]"
                      title="Admit to stage"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateGuest(g.id, { micMuted: !g.micMuted })}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] text-amber-500"
                      title="Toggle mic"
                    >
                      {g.micMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateGuest(g.id, { camEnabled: !g.camEnabled })}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] text-[#38BDF8]"
                      title="Toggle camera"
                    >
                      {g.camEnabled ? <Camera className="w-3.5 h-3.5" /> : <CameraOff className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateGuest(g.id, { status: 'removed' })}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] text-amber-600"
                      title="Remove from stage"
                    >
                      <UserX className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteGuest(g.id)}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] text-[#EF4444]"
                      title="Delete invite"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default GuestsPage;
