import React, { useEffect, useState } from 'react';
import { Globe, Moon, Settings as SettingsIcon, Sun } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CurrencyDisplay, LanguageCode, UserAccount } from '../../types/kasit';

export const SettingsPage: React.FC = () => {
  const { lang, setLang, currency, setCurrency, theme, setTheme, user, token, setAuth, apiFetch, notify } = useApp();
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>(user?.preferredLanguage || lang);
  const [currencyDisplay, setCurrencyDisplay] = useState<CurrencyDisplay>(user?.currencyDisplay || currency);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    setPreferredLanguage(user.preferredLanguage || 'fa');
    setCurrencyDisplay(user.currencyDisplay || 'toman');
  }, [user]);

  const savePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ user: UserAccount }>('/api/v1/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          preferredLanguage,
          currencyDisplay,
        }),
      });
      setAuth(token, res.user);
      setLang(res.user.preferredLanguage);
      setCurrency(res.user.currencyDisplay);
      notify(lang === 'fa' ? 'تنظیمات رابط کاربری ذخیره شد.' : 'Workspace preferences saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <SettingsIcon className="w-5 h-5 text-[#38BDF8]" />
          <span>{lang === 'fa' ? 'تنظیمات زبان، ارز و برگزیده‌های پنل' : 'Workspace Settings'}</span>
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {lang === 'fa'
            ? 'انتخاب زبان رابط کاربری، جهت RTL/LTR، پوسته تیره یا روشن و واحد نمایش قیمت‌ها'
            : 'Configure UI language, RTL/LTR layout direction, dark/light appearance, and currency format'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={savePreferences}
          className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-5"
        >
          <div className="space-y-2">
            <label className="text-xs font-semibold flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-[#22C6A3]" />
              <span>{lang === 'fa' ? 'زبان پیش‌فرض حساب' : 'Preferred Account Language'}</span>
            </label>
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              {(
                [
                  { code: 'fa', label: 'فارسی (RTL)' },
                  { code: 'en', label: 'English (LTR)' },
                  { code: 'ar', label: 'العربية (RTL)' },
                ] as const
              ).map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => setPreferredLanguage(item.code)}
                  className={`py-2.5 px-3 rounded-xl border font-semibold ${
                    preferredLanguage === item.code
                      ? 'border-[#22C6A3] bg-[#22C6A3]/10 text-[#0D9488] dark:text-[#22C6A3]'
                      : 'border-slate-200 dark:border-[#23334E]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold block">
              {lang === 'fa' ? 'واحد نمایش مبالغ مالی' : 'Currency Display Format'}
            </label>
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              {(
                [
                  { code: 'toman', label: lang === 'fa' ? 'تومان (Toman)' : 'Toman' },
                  { code: 'rial', label: lang === 'fa' ? 'ریال (Rial)' : 'Rial' },
                  { code: 'usd', label: 'USD ($)' },
                ] as const
              ).map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => setCurrencyDisplay(item.code)}
                  className={`py-2.5 px-3 rounded-xl border font-semibold ${
                    currencyDisplay === item.code
                      ? 'border-[#22C6A3] bg-[#22C6A3]/10 text-[#0D9488] dark:text-[#22C6A3]'
                      : 'border-slate-200 dark:border-[#23334E]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-xs font-semibold disabled:opacity-60"
          >
            {saving ? '...' : lang === 'fa' ? 'ذخیره تنظیمات در حساب' : 'Save Preferences'}
          </button>
        </form>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-5 space-y-4 h-fit">
          <h2 className="text-sm font-bold">{lang === 'fa' ? 'پوسته ظاهری (Theme)' : 'Display Appearance'}</h2>
          <p className="text-xs text-slate-500">
            {lang === 'fa'
              ? 'تغییر بین نمای تیره استودیو و نمای روشن مرورگر'
              : 'Switch between high-contrast Studio Dark and Daylight UI.'}
          </p>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`flex items-center justify-center gap-2 py-3 rounded-xl border font-semibold ${
                theme === 'dark'
                  ? 'border-[#22C6A3] bg-[#22C6A3]/10 text-[#22C6A3]'
                  : 'border-slate-200 dark:border-[#23334E]'
              }`}
            >
              <Moon className="w-4 h-4" />
              <span>{lang === 'fa' ? 'حالت تیره' : 'Dark Mode'}</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`flex items-center justify-center gap-2 py-3 rounded-xl border font-semibold ${
                theme === 'light'
                  ? 'border-[#22C6A3] bg-[#22C6A3]/10 text-[#0D9488]'
                  : 'border-slate-200 dark:border-[#23334E]'
              }`}
            >
              <Sun className="w-4 h-4" />
              <span>{lang === 'fa' ? 'حالت روشن' : 'Light Mode'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
