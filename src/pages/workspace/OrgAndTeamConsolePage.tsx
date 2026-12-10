import React, { useCallback, useEffect, useState } from 'react';
import { Search, Trash2, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { InvoiceItem, LiveStreamSession, SubscriptionPlan, TeamMember, UserRole } from '../../types/kasit';
import { formatMoney } from '../../utils/formatters';

export const OrgAndTeamConsolePage: React.FC = () => {
  const { lang, currency, apiFetch, notify } = useApp();
  const [overview, setOverview] = useState<{
    plan: SubscriptionPlan | null;
    members: TeamMember[];
    streamsCount: number;
    liveStreamsCount: number;
    destinationsCount: number;
    invoices: InvoiceItem[];
  }>({
    plan: null,
    members: [],
    streamsCount: 0,
    liveStreamsCount: 0,
    destinationsCount: 0,
    invoices: [],
  });
  const [streams, setStreams] = useState<LiveStreamSession[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>(UserRole.StreamOperator);
  const [memberSearch, setMemberSearch] = useState('');

  const loadOrg = useCallback(async () => {
    try {
      const [ov, st] = await Promise.all([
        apiFetch<typeof overview>('/api/v1/org/overview'),
        apiFetch<{ streams: LiveStreamSession[] }>('/api/v1/streams'),
      ]);
      setOverview(ov);
      setStreams(st.streams || []);
    } catch {
      // ignore
    }
  }, [apiFetch]);

  useEffect(() => {
    loadOrg();
  }, [loadOrg]);

  const inviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ member: TeamMember }>('/api/v1/teams', {
        method: 'POST',
        body: JSON.stringify({ email: inviteEmail, name: inviteName, role: inviteRole }),
      });
      setOverview((prev) => ({ ...prev, members: [...prev.members, res.member] }));
      setInviteEmail('');
      setInviteName('');
      notify(lang === 'fa' ? 'عضو جدید به سازمان دعوت شد.' : 'Member invited.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const updateMember = async (
    id: string,
    patch: { role?: UserRole; status?: TeamMember['status']; assignedStreamIds?: string[] }
  ) => {
    const res = await apiFetch<{ member: TeamMember }>(`/api/v1/teams/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    setOverview((prev) => ({
      ...prev,
      members: prev.members.map((m) => (m.id === id ? res.member : m)),
    }));
    notify(lang === 'fa' ? 'سطح دسترسی عضو تیم به‌روزرسانی شد.' : 'Member updated.', 'success');
  };

  const removeMember = async (id: string) => {
    try {
      await apiFetch(`/api/v1/teams/${id}`, { method: 'DELETE' });
      setOverview((prev) => ({
        ...prev,
        members: prev.members.filter((m) => m.id !== id),
      }));
      notify(lang === 'fa' ? 'عضو از سازمان حذف شد.' : 'Member removed.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const toggleStreamAssignment = async (member: TeamMember, streamId: string) => {
    const current = member.assignedStreamIds || [];
    const next = current.includes(streamId)
      ? current.filter((x) => x !== streamId)
      : [...current, streamId];
    await updateMember(member.id, { assignedStreamIds: next });
  };

  const seatLimit = Math.max(1, overview.plan?.teamMembersLimit || 1);
  const destLimit = Math.max(1, overview.plan?.maxDestinations || 2);
  const seatPct = Math.min(100, Math.round((overview.members.length / seatLimit) * 100));
  const destPct = Math.min(100, Math.round((overview.destinationsCount / destLimit) * 100));

  const filteredMembers = overview.members.filter((m) => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return true;
    return m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q) || m.role.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Users className="w-5 h-5 text-[#22C6A3]" />
          <span>{lang === 'fa' ? 'کنسول سازمان و مدیریت تیم' : 'Organization & Team Operations'}</span>
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {lang === 'fa'
            ? 'مدیریت سهمیه سازمانی، دعوت و تغییر نقش همکاران و تخصیص استریم‌های خاص به اپراتورها'
            : 'Manage organizational quotas, member roles, status controls, and per-stream operator assignments'}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{lang === 'fa' ? 'اعضای تیم / سقف پلن' : 'Team Seats / Quota'}</span>
            <span className="font-mono tabular-nums">{seatPct}%</span>
          </div>
          <div className="text-xl font-bold font-mono tabular-nums">
            {overview.members.length} / {seatLimit}
          </div>
          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-[#0B1220] overflow-hidden">
            <div className="h-full bg-[#22C6A3]" style={{ width: `${seatPct}%` }} />
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{lang === 'fa' ? 'مقصدهای متصل / سقف' : 'Destinations / Quota'}</span>
            <span className="font-mono tabular-nums">{destPct}%</span>
          </div>
          <div className="text-xl font-bold font-mono tabular-nums">
            {overview.destinationsCount} / {destLimit}
          </div>
          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-[#0B1220] overflow-hidden">
            <div className="h-full bg-[#38BDF8]" style={{ width: `${destPct}%` }} />
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32]">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'استریم‌های زنده / کل' : 'Live / Total Streams'}</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#22C6A3]">
            {overview.liveStreamsCount} / {overview.streamsCount}
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32]">
          <div className="text-xs text-slate-500">{lang === 'fa' ? 'پلن فعال سازمان' : 'Active Plan'}</div>
          <div className="mt-1 text-lg font-bold">
            {lang === 'fa' ? overview.plan?.nameFa : overview.plan?.nameEn}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={inviteMember}
          className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3 h-fit"
        >
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'دعوت عضو جدید سازمان' : 'Invite Team Member'}</h2>
          <input
            type="text"
            value={inviteName}
            onChange={(e) => setInviteName(e.target.value)}
            placeholder={lang === 'fa' ? 'نام و نام خانوادگی' : 'Full name'}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <input
            type="email"
            required
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="operator@org.ir"
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <select
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value as UserRole)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs font-mono"
          >
            <option value={UserRole.TeamManager}>team_manager</option>
            <option value={UserRole.StreamOperator}>stream_operator</option>
            <option value={UserRole.Moderator}>moderator</option>
            <option value={UserRole.Editor}>editor</option>
            <option value={UserRole.Viewer}>viewer</option>
          </select>
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
          >
            {lang === 'fa' ? 'ثبت عضو و ارسال دعوت' : 'Add Organization Member'}
          </button>
        </form>

        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-bold">
              {lang === 'fa' ? 'ماتریس اعضا و تخصیص استریم‌ها' : 'Member Roles & Stream Assignments'}
            </h2>
            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
              <input
                type="search"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder={lang === 'fa' ? 'جست‌وجوی عضو...' : 'Search member...'}
                className="w-full ps-8 pe-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-xs"
              />
            </div>
          </div>

          {filteredMembers.length === 0 ? (
            <div className="text-xs text-slate-500 text-center py-8">
              {lang === 'fa' ? 'عضوی یافت نشد.' : 'No organization members match your query.'}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredMembers.map((m) => (
                <div
                  key={m.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-sm">{m.name}</div>
                      <div className="font-mono text-slate-500">{m.email}</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={m.role}
                        onChange={(e) => updateMember(m.id, { role: e.target.value as UserRole })}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32] font-mono"
                      >
                        <option value={UserRole.OrganizationOwner}>organization_owner</option>
                        <option value={UserRole.TeamManager}>team_manager</option>
                        <option value={UserRole.StreamOperator}>stream_operator</option>
                        <option value={UserRole.Moderator}>moderator</option>
                        <option value={UserRole.Editor}>editor</option>
                        <option value={UserRole.Viewer}>viewer</option>
                      </select>
                      <select
                        value={m.status}
                        onChange={(e) =>
                          updateMember(m.id, { status: e.target.value as TeamMember['status'] })
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32] font-mono"
                      >
                        <option value="invited">invited</option>
                        <option value="active">active</option>
                        <option value="suspended">suspended</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => removeMember(m.id)}
                        className="p-1.5 text-slate-400 hover:text-[#EF4444]"
                        title={lang === 'fa' ? 'حذف عضو' : 'Remove'}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {streams.length > 0 && (
                    <div className="pt-2 border-t border-slate-200 dark:border-[#23334E]">
                      <div className="text-[11px] text-slate-500 mb-1.5">
                        {lang === 'fa' ? 'استریم‌های واگذارشده به این عضو:' : 'Assigned Streams:'}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {streams.map((st) => {
                          const assigned = (m.assignedStreamIds || []).includes(st.id);
                          return (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => toggleStreamAssignment(m, st.id)}
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium ${
                                assigned
                                  ? 'border-[#22C6A3] bg-[#22C6A3]/10 text-[#0D9488] dark:text-[#22C6A3]'
                                  : 'border-slate-200 dark:border-[#23334E]'
                              }`}
                            >
                              {st.title}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {overview.invoices.length > 0 && (
            <div className="pt-4 border-t border-slate-200 dark:border-[#23334E] space-y-2">
              <h3 className="text-xs font-bold">{lang === 'fa' ? 'آخرین فاکتورهای سازمانی' : 'Recent Invoices'}</h3>
              {overview.invoices.slice(0, 4).map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between text-xs p-2.5 rounded-lg border border-slate-200 dark:border-[#23334E]"
                >
                  <span className="font-mono">{inv.invoiceNumber} · {inv.planName}</span>
                  <span className="font-mono tabular-nums">{formatMoney(inv.totalRial, currency, lang)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
