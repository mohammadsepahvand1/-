import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';

export const ContactPage: React.FC = () => {
  const { lang, apiFetch, notify } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch('/api/v1/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, subject, message }),
      });
      setSent(true);
      notify(lang === 'fa' ? 'پیام شما با موفقیت ثبت شد.' : 'Message sent successfully.', 'success');
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <h1 className="text-3xl font-bold text-slate-900 dark:text-[#EEF4FF]">
        {lang === 'fa' ? 'تماس با تیم کاسیت استریم' : 'Contact Kasit Stream'}
      </h1>
      {sent && (
        <div className="rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/10 p-4 text-sm text-[#16A34A] dark:text-[#22C55E]">
          {lang === 'fa'
            ? 'درخواست شما در سیستم پشتیبانی ثبت شد و کارشناسان Kasit AI پیگیری خواهند کرد.'
            : 'Your message has been recorded in our support queue.'}
        </div>
      )}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 dark:border-[#23334E] bg-white dark:bg-[#141F32] p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1.5">
              {lang === 'fa' ? 'نام و نام خانوادگی' : 'Full Name'}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5">
              {lang === 'fa' ? 'ایمیل' : 'Email'}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium mb-1.5">
            {lang === 'fa' ? 'موضوع' : 'Subject'}
          </label>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1.5">
            {lang === 'fa' ? 'پیام شما' : 'Message'}
          </label>
          <textarea
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#23334E] bg-[#F8FAFC] dark:bg-[#0B1220] text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="px-6 py-2.5 rounded-xl bg-[#0D9488] dark:bg-[#22C6A3] text-white dark:text-[#06211B] text-sm font-semibold disabled:opacity-60"
        >
          {submitting
            ? lang === 'fa'
              ? 'در حال ارسال...'
              : 'Sending...'
            : lang === 'fa'
            ? 'ارسال پیام'
            : 'Send Message'}
        </button>
      </form>
    </div>
  );
};

export default ContactPage;
