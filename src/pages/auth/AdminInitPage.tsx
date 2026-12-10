import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UserAccount } from '../../types/kasit';

export const AdminInitPage: React.FC = () => {
  const { lang, navigate, setAuth, apiFetch, notify } = useApp();
  const [checked, setChecked] = useState(false);
  const [requiresAdminClaim, setRequiresAdminClaim] = useState(false);
  const [passcodeRequired, setPasscodeRequired] = useState(false);
  const [claimPasscode, setClaimPasscode] = useState('');
  const [claimEmail, setClaimEmail] = useState('');
  const [claimUsername, setClaimUsername] = useState('');
  const [claimFullName, setClaimFullName] = useState('');
  const [claimPassword, setClaimPassword] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch('/api/v1/auth/bootstrap-status')
      .then((r) => r.json())
      .then((d) => {
        setRequiresAdminClaim(Boolean(d.requiresAdminClaim));
        setPasscodeRequired(Boolean(d.passcodeRequired));
        if (!d.requiresAdminClaim) {
          navigate('/login');
        }
      })
      .catch(() => {})
      .finally(() => setChecked(true));
  }, [navigate]);

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: UserAccount }>('/api/v1/auth/claim-admin', {
        method: 'POST',
        body: JSON.stringify({
          email: claimEmail,
          username: claimUsername,
          fullName: claimFullName,
          password: claimPassword,
          passcode: passcodeRequired ? claimPasscode : undefined,
        }),
      });
      setAuth(data.token, data.user);
      notify(
        lang === 'fa' ? 'حساب مدیر ارشد سیستم ایجاد شد.' : 'Super Admin account initialized.',
        'success'
      );
      navigate('/app/admin');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Initialization failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  if (!checked || !requiresAdminClaim) {
    return null;
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <div className="rounded-2xl border border-[#22C6A3]/50 bg-white dark:bg-[#141F32] p-6 space-y-4">
        <div className="flex items-center gap-2 text-[#0D9488] dark:text-[#22C6A3] text-sm font-bold">
          <ShieldCheck className="w-5 h-5" />
          <span>
            {lang === 'fa' ? 'ثبت مدیر ارشد سیستم' : 'Initialize System Super Admin'}
          </span>
        </div>
        <form onSubmit={handleClaimAdmin} className="space-y-3">
          <input
            type="text"
            required
            value={claimFullName}
            onChange={(e) => setClaimFullName(e.target.value)}
            placeholder={lang === 'fa' ? 'نام کامل مدیر' : 'Full Name'}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={claimUsername}
              onChange={(e) => setClaimUsername(e.target.value)}
              placeholder={lang === 'fa' ? 'نام کاربری' : 'Username'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
            />
            <input
              type="email"
              required
              value={claimEmail}
              onChange={(e) => setClaimEmail(e.target.value)}
              placeholder={lang === 'fa' ? 'ایمیل' : 'Email'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
            />
          </div>
          <input
            type="password"
            required
            minLength={8}
            value={claimPassword}
            onChange={(e) => setClaimPassword(e.target.value)}
            placeholder={lang === 'fa' ? 'رمز عبور قوی (حداقل ۸ کاراکتر)' : 'Strong password (min 8 chars)'}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
          {passcodeRequired && (
            <input
              type="password"
              required
              value={claimPasscode}
              onChange={(e) => setClaimPasscode(e.target.value)}
              placeholder={lang === 'fa' ? 'رمز راه‌اندازی سرور' : 'Server Setup Passcode'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm font-mono"
            />
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold"
          >
            {lang === 'fa' ? 'ایجاد حساب مدیر ارشد و ورود' : 'Create Super Admin & Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default AdminInitPage;
