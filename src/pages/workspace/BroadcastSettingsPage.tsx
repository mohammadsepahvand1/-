import React, { useState } from 'react';
import { Sliders } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AspectRatioMode, UserAccount } from '../../types/kasit';

export const BroadcastSettingsPage: React.FC = () => {
  const { lang, user, token, setAuth, apiFetch, notify } = useApp();
  const [defRes, setDefRes] = useState(user?.broadcastDefaults?.resolution || '1080p');
  const [defFps, setDefFps] = useState(user?.broadcastDefaults?.fps || 30);
  const [defBitrate, setDefBitrate] = useState(user?.broadcastDefaults?.videoBitrateKbps || 4500);
  const [defAspect] = useState<AspectRatioMode>(user?.broadcastDefaults?.aspectRatio || '16:9');
  const [recordByDefault, setRecordByDefault] = useState(Boolean(user?.broadcastDefaults?.recordByDefault ?? true));
  const [retentionDays, setRetentionDays] = useState(user?.broadcastDefaults?.retentionDays || 30);
  const [emailAlerts, setEmailAlerts] = useState(Boolean(user?.notificationPrefs?.emailAlerts ?? true));
  const [smsAlerts, setSmsAlerts] = useState(Boolean(user?.notificationPrefs?.smsAlerts));
  const [streamDropAlert, setStreamDropAlert] = useState(Boolean(user?.notificationPrefs?.streamDropAlert ?? true));
  const [billingAlert, setBillingAlert] = useState(Boolean(user?.notificationPrefs?.billingAlert ?? true));

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ user: UserAccount }>('/api/v1/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          broadcastDefaults: {
            resolution: defRes,
            fps: defFps,
            videoBitrateKbps: defBitrate,
            aspectRatio: defAspect,
            recordByDefault,
            retentionDays,
          },
          notificationPrefs: {
            emailAlerts,
            smsAlerts,
            streamDropAlert,
            billingAlert,
          },
        }),
      });
      setAuth(token, res.user);
      notify(lang === 'fa' ? 'تنظیمات پیش‌فرض پخش و اعلان‌ها ذخیره شد.' : 'Broadcast settings saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Sliders className="w-5 h-5 text-[#22C6A3]" />
          <span>{lang === 'fa' ? 'تنظیمات پیش‌فرض پخش و اعلان‌ها' : 'Broadcast Defaults & Notification Settings'}</span>
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {lang === 'fa'
            ? 'تعریف پروفایل کیفیت پیش‌فرض برای استریم‌های جدید و تنظیم کانال‌های دریافت هشدار'
            : 'Default stream quality template and delivery alert channels'}
        </p>
      </div>

      <form onSubmit={saveSettings} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'پروفایل پیش‌فرض کیفیت استریم‌ها' : 'Default Encoding Profile'}</h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-slate-500 mb-1">Resolution</label>
              <select
                value={defRes}
                onChange={(e) => setDefRes(e.target.value as typeof defRes)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
              >
                {['480p', '720p', '1080p', '1440p', '2160p'].map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">FPS</label>
              <select
                value={defFps}
                onChange={(e) => setDefFps(Number(e.target.value) as typeof defFps)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono"
              >
                {[24, 25, 30, 50, 60].map((f) => (
                  <option key={f} value={f}>{f} fps</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Bitrate (Kbps)</label>
              <input
                type="number"
                min={500}
                max={25000}
                value={defBitrate}
                onChange={(e) => setDefBitrate(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Retention (Days)</label>
              <input
                type="number"
                min={1}
                max={365}
                value={retentionDays}
                onChange={(e) => setRetentionDays(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] font-mono tabular-nums"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={recordByDefault}
              onChange={(e) => setRecordByDefault(e.target.checked)}
              className="accent-[#22C6A3]"
            />
            <span>{lang === 'fa' ? 'فعال‌بودن پیش‌فرض ضبط خودکار ابری هنگام ساخت استریم' : 'Enable Cloud Recording by default'}</span>
          </label>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'ترجیحات هشدار و اطلاع‌رسانی' : 'Alert & Notification Channels'}</h2>
          <div className="space-y-3 text-xs">
            {(
              [
                ['emailAlerts', emailAlerts, setEmailAlerts, lang === 'fa' ? 'دریافت گزارش‌های امنیتی و پخش از طریق ایمیل' : 'Email delivery alerts'],
                ['smsAlerts', smsAlerts, setSmsAlerts, lang === 'fa' ? 'هشدار پیامکی در زمان قطع اضطراری رله' : 'SMS emergency relay alerts'],
                ['streamDropAlert', streamDropAlert, setStreamDropAlert, lang === 'fa' ? 'اعلان آنی در افت بیت‌ریت یا قطع مقصد' : 'Real-time stream drop alerts'],
                ['billingAlert', billingAlert, setBillingAlert, lang === 'fa' ? 'یادآور اتمام ترافیک یا تمدید اشتراک' : 'Quota & billing alerts'],
              ] as const
            ).map(([key, val, setter, label]) => (
              <label
                key={key}
                className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-[#23334E] cursor-pointer"
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={val}
                  onChange={(e) => setter(e.target.checked)}
                  className="accent-[#22C6A3]"
                />
              </label>
            ))}
          </div>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-lg bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold"
          >
            {lang === 'fa' ? 'ذخیره تنظیمات پخش و اعلان‌ها' : 'Save Broadcast Settings'}
          </button>
        </div>
      </form>
    </div>
  );
};
