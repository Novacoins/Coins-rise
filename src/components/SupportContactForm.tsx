import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Mail, Send } from 'lucide-react';
import { useCoinsRise } from '../context/CoinsRiseContext';
import { SUPPORT_CATEGORIES } from '../shared/constants';

export interface SupportTicketItem {
  id: string;
  fullName?: string;
  replyEmail?: string;
  subject: string;
  category: string;
  message: string;
  status: string;
  emailDelivered?: boolean;
  emailDeliveryStatus?: string;
  adminReply?: string;
  repliedAt?: string;
  createdAt: string;
}

interface SupportContactFormProps {
  title?: string;
  subtitle?: string;
  defaultCategory?: string;
  showCategorySelect?: boolean;
  onTicketCreated?: (ticket: SupportTicketItem) => void;
  externalNotice?: { ticketId: string; category: string; email?: string } | null;
  externalError?: { ticketId?: string; message: string } | null;
  onClearExternalFeedback?: () => void;
}

const EMAIL_VALIDATION_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const SupportContactForm: React.FC<SupportContactFormProps> = ({
  title = 'Send a Message to Support',
  subtitle = 'Explain your problem, ask a question, report a technical issue, or request assistance. Replies are sent to the email address you provide below.',
  defaultCategory = SUPPORT_CATEGORIES[0],
  showCategorySelect = true,
  onTicketCreated,
  externalNotice,
  externalError,
  onClearExternalFeedback,
}) => {
  const { user, firebaseUser, apiFetch, notify, iamSetupRequired } = useCoinsRise();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<string>(defaultCategory);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [clientRequestId, setClientRequestId] = useState(
    () => `sup_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
  );
  const [submittedNotice, setSubmittedNotice] = useState<{
    ticketId: string;
    category: string;
    email: string;
  } | null>(null);
  const [submitError, setSubmitError] = useState<{ ticketId?: string; message: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    fullName?: string;
    email?: string;
    subject?: string;
    message?: string;
  }>({});

  const prefilledNameRef = useRef(false);
  const prefilledEmailRef = useRef(false);
  const submittingLockRef = useRef(false);

  useEffect(() => {
    if (!prefilledNameRef.current && user?.displayName && !user.displayName.startsWith('Miner ')) {
      setFullName(user.displayName);
      prefilledNameRef.current = true;
    }
  }, [user?.displayName]);

  useEffect(() => {
    const accountEmail = user?.linkedEmail || firebaseUser?.email || '';
    if (!prefilledEmailRef.current && accountEmail && EMAIL_VALIDATION_REGEX.test(accountEmail)) {
      setEmail(accountEmail);
      prefilledEmailRef.current = true;
    }
  }, [user?.linkedEmail, firebaseUser?.email]);

  const validateFields = () => {
    const errors: typeof fieldErrors = {};
    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    const cleanSubject = subject.trim();
    const cleanMessage = message.trim();

    if (cleanName.length < 2) {
      errors.fullName = 'Please enter your full name (at least 2 characters).';
    }
    if (!cleanEmail || !EMAIL_VALIDATION_REGEX.test(cleanEmail)) {
      errors.email = 'Please enter a valid email address so our team can reply to you.';
    }
    if (cleanSubject.length < 2) {
      errors.subject = 'Please enter a short subject for your message.';
    }
    if (cleanMessage.length < 10) {
      errors.message = 'Please write a clear message describing your question or issue (at least 10 characters).';
    }
    setFieldErrors(errors);
    return {
      isValid: Object.keys(errors).length === 0,
      cleanName,
      cleanEmail,
      cleanSubject,
      cleanMessage,
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending || submittingLockRef.current) return;

    onClearExternalFeedback?.();
    setSubmittedNotice(null);
    setSubmitError(null);

    const { isValid, cleanName, cleanEmail, cleanSubject, cleanMessage } = validateFields();
    if (!isValid) {
      const firstErr =
        'Please complete all required fields and provide a valid email address before sending.';
      setSubmitError({ message: firstErr });
      notify('error', firstErr);
      return;
    }

    submittingLockRef.current = true;
    setSending(true);
    try {
      const res = await apiFetch('/api/support/ticket', {
        method: 'POST',
        body: JSON.stringify({
          fullName: cleanName,
          email: cleanEmail,
          subject: cleanSubject,
          category,
          message: cleanMessage,
          clientRequestId,
        }),
      });

      if (res?.emailDelivered !== true) {
        throw Object.assign(
          new Error('Your message could not be confirmed by our email service. Please try again.'),
          { payload: res }
        );
      }

      const newTicket: SupportTicketItem = {
        id: res.ticketId,
        fullName: cleanName,
        replyEmail: cleanEmail,
        subject: cleanSubject,
        category,
        message: cleanMessage,
        status: 'open',
        emailDelivered: true,
        emailDeliveryStatus: 'sent',
        createdAt: res.createdAt || new Date().toISOString(),
      };
      onTicketCreated?.(newTicket);
      setSubmittedNotice({ ticketId: res.ticketId, category, email: cleanEmail });
      setSubject('');
      setMessage('');
      setFieldErrors({});
      setClientRequestId(`sup_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
      notify('success', 'Your message has been sent successfully! Our support team will get back to you.');
    } catch (err: any) {
      const savedTicketId = err?.payload?.ticketId;
      if (savedTicketId) {
        onTicketCreated?.({
          id: savedTicketId,
          fullName: cleanName,
          replyEmail: cleanEmail,
          subject: cleanSubject,
          category,
          message: cleanMessage,
          status: err?.payload?.status || 'open',
          emailDelivered: false,
          emailDeliveryStatus: err?.payload?.emailDeliveryStatus || 'failed',
          createdAt: err?.payload?.createdAt || new Date().toISOString(),
        });
        setClientRequestId(`sup_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
      }
      const errMsg =
        err?.message || 'Unable to send your message right now. Please check your details and try again.';
      setSubmitError({ ticketId: savedTicketId, message: errMsg });
      notify('error', errMsg);
    } finally {
      submittingLockRef.current = false;
      setSending(false);
    }
  };

  const activeNotice = submittedNotice || externalNotice || null;
  const activeError = submitError || externalError || null;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-2xl bg-[#0e0c08] border border-stone-800 p-4 sm:p-5 space-y-4"
    >
      <div>
        <h2 className="text-sm sm:text-base font-bold text-white">{title}</h2>
        <p className="text-xs text-stone-400 mt-1 leading-relaxed">{subtitle}</p>
      </div>

      {activeNotice && (
        <div
          role="status"
          className="rounded-xl bg-emerald-950/50 border border-emerald-500/45 p-3.5 text-xs text-emerald-100 flex items-start gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold text-emerald-200">
              Your message has been sent successfully! Our support team will get back to you.
            </div>
            <div className="text-emerald-100/90">
              {activeNotice.email ? (
                <>
                  Replies will be sent to <strong className="text-white">{activeNotice.email}</strong> ·{' '}
                </>
              ) : null}
              Category: <strong className="text-white">{activeNotice.category}</strong> · Reference ID:{' '}
              <span className="font-mono-tabular text-[#fde68a]">{activeNotice.ticketId}</span>
            </div>
          </div>
        </div>
      )}

      {activeError && (
        <div
          role="alert"
          className="rounded-xl bg-red-950/50 border border-red-500/45 p-3.5 text-xs text-red-100 flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold text-red-200">Message Not Sent</div>
            <div className="text-red-100/90 leading-relaxed">{activeError.message}</div>
            {activeError.ticketId && (
              <div className="text-red-200/80">
                Saved Reference ID:{' '}
                <span className="font-mono-tabular text-[#fde68a]">{activeError.ticketId}</span> — you can edit and
                try again or use Retry Email Delivery below.
              </div>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="space-y-1">
          <label htmlFor="support-full-name" className="text-xs font-semibold text-stone-200 block">
            Full Name <span className="text-[#f5b726]">*</span>
          </label>
          <input
            id="support-full-name"
            name="fullName"
            type="text"
            required
            minLength={2}
            maxLength={80}
            autoComplete="name"
            disabled={sending}
            value={fullName}
            onChange={(e) => {
              prefilledNameRef.current = true;
              setFullName(e.target.value);
              if (fieldErrors.fullName) setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
            }}
            placeholder="Your full name"
            className="w-full min-h-[44px] bg-black/50 border border-stone-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-stone-500 focus:outline-none focus:border-[#f5b726] disabled:opacity-60"
          />
          {fieldErrors.fullName && (
            <p className="text-[11px] text-red-400">{fieldErrors.fullName}</p>
          )}
        </div>

        <div className="space-y-1">
          <label htmlFor="support-email" className="text-xs font-semibold text-stone-200 block">
            Email Address <span className="text-[#f5b726]">*</span>
          </label>
          <input
            id="support-email"
            name="email"
            type="email"
            required
            maxLength={160}
            autoComplete="email"
            inputMode="email"
            disabled={sending}
            value={email}
            onChange={(e) => {
              prefilledEmailRef.current = true;
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
            }}
            placeholder="you@example.com"
            className="w-full min-h-[44px] bg-black/50 border border-stone-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-stone-500 focus:outline-none focus:border-[#f5b726] disabled:opacity-60"
          />
          {fieldErrors.email && <p className="text-[11px] text-red-400">{fieldErrors.email}</p>}
        </div>
      </div>

      <div className={`grid grid-cols-1 ${showCategorySelect ? 'sm:grid-cols-2' : ''} gap-3.5`}>
        <div className="space-y-1">
          <label htmlFor="support-subject" className="text-xs font-semibold text-stone-200 block">
            Subject <span className="text-[#f5b726]">*</span>
          </label>
          <input
            id="support-subject"
            name="subject"
            type="text"
            required
            minLength={2}
            maxLength={120}
            disabled={sending}
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              if (fieldErrors.subject) setFieldErrors((prev) => ({ ...prev, subject: undefined }));
            }}
            placeholder="Brief summary of your question or issue"
            className="w-full min-h-[44px] bg-black/50 border border-stone-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-stone-500 focus:outline-none focus:border-[#f5b726] disabled:opacity-60"
          />
          {fieldErrors.subject && <p className="text-[11px] text-red-400">{fieldErrors.subject}</p>}
        </div>

        {showCategorySelect && (
          <div className="space-y-1">
            <label htmlFor="support-category" className="text-xs font-semibold text-stone-200 block">
              Category
            </label>
            <select
              id="support-category"
              name="category"
              required
              disabled={sending}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[44px] bg-black/50 border border-stone-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#f5b726] disabled:opacity-60"
            >
              {SUPPORT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat} className="bg-[#110e09] text-white">
                  {cat}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="space-y-1">
        <label htmlFor="support-message" className="text-xs font-semibold text-stone-200 block">
          Message <span className="text-[#f5b726]">*</span>
        </label>
        <textarea
          id="support-message"
          name="message"
          rows={5}
          required
          minLength={10}
          maxLength={3000}
          disabled={sending}
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            if (fieldErrors.message) setFieldErrors((prev) => ({ ...prev, message: undefined }));
          }}
          placeholder="Explain your problem, ask a question, report a technical issue, or request assistance (minimum 10 characters)…"
          className="w-full bg-black/50 border border-stone-700 rounded-xl p-3.5 text-sm text-white placeholder:text-stone-500 focus:outline-none focus:border-[#f5b726] disabled:opacity-60"
        />
        <div className="flex items-center justify-between gap-2 text-[11px]">
          {fieldErrors.message ? (
            <span className="text-red-400">{fieldErrors.message}</span>
          ) : (
            <span className="text-stone-500">Include any helpful steps or account details.</span>
          )}
          <span className="text-stone-500 font-mono-tabular shrink-0">{message.trim().length}/3000</span>
        </div>
      </div>

      <div className="rounded-xl bg-black/40 border border-stone-800/90 px-3.5 py-2.5 flex items-start gap-2.5 text-[11px] text-stone-300 leading-relaxed">
        <Mail className="w-4 h-4 text-[#f5b726] shrink-0 mt-0.5" />
        <span>
          Submitting this form sends a message directly to the Coins Rise support team. You will receive replies via
          the email address you provide above (email support — not live chat).
        </span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <button
          type="submit"
          disabled={sending || iamSetupRequired}
          className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-xl bg-[#f5b726] hover:bg-[#fbbf24] text-black font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
        >
          {sending ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Sending Message…
            </>
          ) : (
            <>
              <Send className="w-4 h-4" />
              Send Message
            </>
          )}
        </button>
        <span className="text-[11px] text-stone-400 text-center sm:text-right">
          Protected against accidental duplicate sends.
        </span>
      </div>
    </form>
  );
};
