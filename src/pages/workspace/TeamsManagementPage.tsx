import React, { useEffect, useState } from 'react';
import { Trash2, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface TeamMemberRow {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
}

export const TeamsManagementPage: React.FC = () => {
  const { lang, apiFetch, notify } = useApp();
  const [members, setMembers] = useState<TeamMemberRow[]>([]);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('stream_operator');

  useEffect(() => {
    apiFetch<{ members: TeamMemberRow[] }>('/api/v1/teams')
      .then((d) => setMembers(d.members || []))
      .catch(() => {});
  }, [apiFetch]);

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ member: TeamMemberRow }>('/api/v1/teams', {
        method: 'POST',
        body: JSON.stringify({ email, name, role }),
      });
      setMembers((prev) => [...prev, res.member]);
      setEmail('');
      setName('');
      notify(lang === 'fa' ? 'دعوت‌نامه عضو تیم ثبت شد.' : 'Team member invited.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const updateRole = async (id: string, nextRole: string) => {
    const res = await apiFetch<{ member: TeamMemberRow }>(`/api/v1/teams/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ role: nextRole }),
    });
    setMembers((prev) => prev.map((m) => (m.id === id ? res.member : m)));
    notify(lang === 'fa' ? 'نقش عضو تیم تغییر یافت.' : 'Role updated.', 'success');
  };

  const remove = async (id: string) => {
    await apiFetch(`/api/v1/teams/${id}`, { method: 'DELETE' });
    setMembers((prev) => prev.filter((m) => m.id !== id));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Users className="w-5 h-5 text-[#22C6A3]" />
          <span>{lang === 'fa' ? 'مدیریت تیم و سازمان' : 'Teams & Organization RBAC'}</span>
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {lang === 'fa'
            ? 'دعوت همکاران و تخصیص نقش‌های اپراتور، ناظر، تدوین‌گر و مدیر تیم'
            : 'Invite collaborators and assign scoped RBAC workspace roles'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={invite}
          className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4 h-fit"
        >
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'افزودن عضو جدید تیم' : 'Invite Team Member'}</h2>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={lang === 'fa' ? 'نام عضو' : 'Member name'}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="member@company.com"
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm font-mono"
          >
            <option value="organization_owner">Organization Owner</option>
            <option value="team_manager">Team Manager</option>
            <option value="stream_operator">Stream Operator</option>
            <option value="moderator">Moderator</option>
            <option value="editor">Editor</option>
            <option value="viewer">Viewer</option>
          </select>
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold"
          >
            {lang === 'fa' ? 'ارسال دعوت' : 'Invite Member'}
          </button>
        </form>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-3">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'اعضای تیم' : 'Team Members'}</h2>
          {members.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              {lang === 'fa' ? 'عضوی اضافه نشده است.' : 'No team members yet.'}
            </p>
          ) : (
            <div className="space-y-2.5">
              {members.map((m) => (
                <div
                  key={m.id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold">{m.name}</div>
                    <div className="text-slate-500 font-mono">
                      {m.email} · {m.status}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={m.role}
                      onChange={(e) => updateRole(m.id, e.target.value)}
                      className="px-2 py-1 rounded-lg border border-slate-300 dark:border-[#23334E] bg-white dark:bg-[#141F32] font-mono"
                    >
                      <option value="organization_owner">organization_owner</option>
                      <option value="team_manager">team_manager</option>
                      <option value="stream_operator">stream_operator</option>
                      <option value="moderator">moderator</option>
                      <option value="editor">editor</option>
                      <option value="viewer">viewer</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => remove(m.id)}
                      className="p-1.5 text-slate-400 hover:text-[#EF4444]"
                    >
                      <Trash2 className="w-4 h-4" />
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
