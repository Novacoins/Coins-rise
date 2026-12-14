export interface Web3FormsSupportPayload {
  accessKey: string;
  ticketId: string;
  fullName: string;
  replyEmail: string;
  subject: string;
  category: string;
  message: string;
  createdAt: string;
  botcheck?: boolean;
}

export interface Web3FormsSubmitResult {
  delivered: boolean;
  errorMessage?: string;
}

export function getBundledWeb3FormsKey(): string {
  const raw =
    typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env.VITE_WEB3FORMS_ACCESS_KEY as string | undefined) ||
        (import.meta.env.VITE_WEB3FORMS_KEY as string | undefined) ||
        ''
      : '';
  return raw.trim();
}

function formatSubmissionTimestamp(iso: string): string {
  try {
    return (
      new Date(iso).toLocaleString('en-US', {
        timeZone: 'UTC',
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      }) + ' UTC'
    );
  } catch {
    return iso;
  }
}

function sanitizeGatewayMessage(raw: string, accessKey: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return '';
  return accessKey ? cleaned.split(accessKey).join('[redacted]') : cleaned;
}

/**
 * Submits support email directly from the user's browser to Web3Forms.
 * Never proxies through the backend server (required by Web3Forms Free plan).
 */
export async function submitSupportEmailViaWeb3Forms(
  payload: Web3FormsSupportPayload
): Promise<Web3FormsSubmitResult> {
  if (payload.botcheck) {
    return { delivered: false, errorMessage: 'Spam check triggered. Please refresh and try again.' };
  }

  const accessKey = payload.accessKey.trim();
  if (!accessKey) {
    return {
      delivered: false,
      errorMessage: 'Web3Forms Access Key is not configured yet.',
    };
  }

  const submittedFormatted = formatSubmissionTimestamp(payload.createdAt);
  const formattedBody = [
    'Coins Rise Support Request',
    '========================================',
    `Ticket ID: ${payload.ticketId}`,
    `Full Name: ${payload.fullName}`,
    `Email Address: ${payload.replyEmail}`,
    `Support Category: ${payload.category}`,
    `Subject: ${payload.subject}`,
    `Submission Date & Time: ${submittedFormatted} (${payload.createdAt})`,
    '',
    'Message:',
    payload.message,
  ].join('\n');

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 15_000);

  try {
    const response = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        access_key: accessKey,
        subject: `Coins Rise Support Request – ${payload.subject} (${payload.category})`,
        from_name: 'Coins Rise Support Request',
        name: payload.fullName,
        email: payload.replyEmail,
        replyto: payload.replyEmail,
        botcheck: false,
        ticket_id: payload.ticketId,
        support_category: payload.category,
        ticket_subject: payload.subject,
        submitted_at: `${submittedFormatted} (${payload.createdAt})`,
        message: formattedBody,
      }),
      signal: controller.signal,
    });

    const data = await response.json().catch(() => null);
    if (response.ok && data?.success === true) {
      return { delivered: true };
    }

    const gatewayMsg =
      typeof data?.message === 'string' ? sanitizeGatewayMessage(data.message, accessKey) : '';
    return {
      delivered: false,
      errorMessage: gatewayMsg || `Web3Forms rejected the request (HTTP ${response.status}).`,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      delivered: false,
      errorMessage: isAbort
        ? 'Email service request timed out. Please try Retry Email Delivery.'
        : 'Could not reach the Web3Forms email service from your browser. Please try Retry Email Delivery.',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
