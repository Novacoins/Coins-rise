import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Mail, RefreshCw, Send } from 'lucide-react';
import { useCoinsRise } from '../context/CoinsRiseContext';
import { SUPPORT_CATEGORIES } from '../shared/constants';
import { getBundledWeb3FormsKey, submitSupportEmailViaWeb3Forms } from '../lib/web3forms';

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
  const [botcheck, setBotcheck] = useState(false);
  const [sending, setSending] = useState(false);
  const [retryingPending, setRetryingPending] = useState(false);
  const [pendingRetryTicket, setPendingRetryTicket] = useState<{
    ticket: SupportTicketItem;
    accessKey: string;
  } | null>(null);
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
  const lastSubmitAttemptAtRef = useRef(0);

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

  const syncDeliveryStatus = async (ticketId: string, delivered: boolean, errorMessage?: string) => {
    try {
      await apiFetch(`/api/support/ticket/${encodeURIComponent(ticketId)}/delivery-status`, {
        method: 'POST',
        body: JSON.stringify({ delivered, errorMessage }),
      });
    } catch {
      // Ticket remains safely saved in Firestore; UI still reflects actual Web3Forms result
    }
  };

  const handleRetryInline = async () => {
    if (!pendingRetryTicket || retryingPending) return;
    setRetryingPending(true);
    setSubmitError(null);
    try {
      let accessKey = pendingRetryTicket.accessKey || getBundledWeb3FormsKey();
      if (!accessKey) {
        const cfg = await apiFetch('/api/support/web3forms-config').catch(() => null);
        accessKey = String(cfg?.accessKey || '');
      }
      const ticket = pendingRetryTicket.ticket;
      const result = await submitSupportEmailViaWeb3Forms({
        accessKey,
        ticketId: ticket.id,
        fullName: ticket.fullName || '',
        replyEmail: ticket.replyEmail || '',
        subject: ticket.subject,
        category: ticket.category,
        message: ticket.message,
        createdAt: ticket.createdAt,
        botcheck,
      });
      await syncDeliveryStatus(ticket.id, result.delivered, result.errorMessage);
      if (!result.delivered) {
        const errMsg = result.errorMessage || 'Web3Forms email delivery failed. Please try again.';
        setSubmitError({ ticketId: ticket.id, message: errMsg });
        notify('error', errMsg);
        return;
      }

      onTicketCreated?.({
        ...ticket,
        emailDelivered: true,
        emailDeliveryStatus: 'sent',
      });
      setPendingRetryTicket(null);
      setSubmittedNotice({
        ticketId: ticket.id,
        category: ticket.category,
        email: ticket.replyEmail || '',
      });
      setSubject('');
      setMessage('');
      setFieldErrors({});
      notify('success', 'Email sent successfully! Our support team will get back to you.');
    } finally {
      setRetryingPending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending || submittingLockRef.current) return;

    if (botcheck) {
      setSubmitError({ message: 'Unable to submit request.' });
      return;
    }

    const nowMs = Date.now();
    if (nowMs - lastSubmitAttemptAtRef.current < 4000) {
      const rateMsg = 'Please wait a few seconds before submitting another support request.';
      setSubmitError({ message: rateMsg });
      notify('error', rateMsg);
      return;
    }

    onClearExternalFeedback?.();
    setSubmittedNotice(null);
    setSubmitError(null);
    setPendingRetryTicket(null);

    const { isValid, cleanName, cleanEmail, cleanSubject, cleanMessage } = validateFields();
    if (!isValid) {
      const firstErr =
        'Please complete all required fields and provide a valid email address before sending.';
      setSubmitError({ message: firstErr });
      notify('error', firstErr);
      return;
    }

    lastSubmitAttemptAtRef.current = nowMs;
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
          botcheck,
          clientRequestId,
        }),
      });

      const createdAt = res.createdAt || new Date().toISOString();
      const baseTicket: SupportTicketItem = {
        id: res.ticketId,
        fullName: cleanName,
        replyEmail: cleanEmail,
        subject: cleanSubject,
        category,
        message: cleanMessage,
        status: res.status || 'open',
        emailDelivered: false,
        emailDeliveryStatus: res.emailDeliveryStatus || 'pending',
        createdAt,
      };

      // Rotate request ID once Firestore ticket exists so retries never duplicate
      setClientRequestId(`sup_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);

      let delivered = res?.emailDelivered === true;
      let deliveryErrMsg = '';
      const accessKey = String(res?.web3formsAccessKey || getBundledWeb3FormsKey() || '');

      if (!delivered) {
        if (res?.deliveryMode === 'web3forms_client' || accessKey) {
          const w3f = await submitSupportEmailViaWeb3Forms({
            accessKey,
            ticketId: res.ticketId,
            fullName: cleanName,
            replyEmail: cleanEmail,
            subject: cleanSubject,
            category,
            message: cleanMessage,
            createdAt,
            botcheck,
          });
          delivered = w3f.delivered;
          deliveryErrMsg = w3f.errorMessage || '';
          await syncDeliveryStatus(res.ticketId, delivered, deliveryErrMsg);
        } else {
          deliveryErrMsg = 'Your message could not be confirmed by our email service. Please try again.';
        }
      }

      if (!delivered) {
        const failedTicket: SupportTicketItem = {
          ...baseTicket,
          emailDelivered: false,
          emailDeliveryStatus: 'failed',
        };
        onTicketCreated?.(failedTicket);
        setPendingRetryTicket({ ticket: failedTicket, accessKey });
        const errMsg =
          deliveryErrMsg ||
          'Ticket saved, but Web3Forms email delivery failed. Click Retry Email Delivery below without creating a duplicate ticket.';
        setSubmitError({ ticketId: res.ticketId, message: errMsg });
        notify('error', errMsg);
        return;
      }

      onTicketCreated?.({
        ...baseTicket,
        emailDelivered: true,
        emailDeliveryStatus: 'sent',
      });
      setSubmittedNotice({ ticketId: res.ticketId, category, email: cleanEmail });
      setSubject('');
      setMessage('');
      setFieldErrors({});
      notify('success', 'Email sent successfully! Our support team will get back to you.');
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
      {/* Hidden Web3Forms spam honeypot field */}
      <input
        type="checkbox"
        name="botcheck"
        tabIndex={-1}
        autoComplete="off"
        checked={botcheck}
        onChange={(e) => setBotcheck(e.target.checked)}
        className="hidden"
        aria-hidden="true"
      />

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
              Email sent successfully — our support team will reply to you soon.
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
          <div className="space-y-1.5 flex-1">
            <div className="font-bold text-red-200">Message Not Sent</div>
            <div className="text-red-100/90 leading-relaxed">{activeError.message}</div>
            {activeError.ticketId && (
              <div className="text-red-200/80 flex flex-wrap items-center gap-2">
                <span>
                  Saved Reference ID:{' '}
                  <span className="font-mono-tabular text-[#fde68a]">{activeError.ticketId}</span> — preserved in Your Tickets.
                </span>
                {pendingRetryTicket?.ticket.id === activeError.ticketId && (
                  <button
                    type="button"
                    disabled={retryingPending}
                    onClick={handleRetryInline}
                    className="px-2.5 py-1 rounded-lg bg-[#f5b726] text-black font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${retryingPending ? 'animate-spin' : ''}`} />
                    {retryingPending ? 'Retrying…' : 'Retry Email Delivery'}
                  </button>
                )}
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
