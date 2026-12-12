/**
 * Status-change + digest notifications via env:
 * - TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID
 * - NTFY_URL (e.g. https://ntfy.sh/my-santa-topic)
 * - SMTP_URL or NOTIFY_WEBHOOK_URL for email-ish / generic webhook
 */

export type NotifyPayload = {
  title: string;
  body: string;
};

export function notificationsConfigured(): boolean {
  return Boolean(
    process.env.NTFY_URL?.trim() ||
      (process.env.TELEGRAM_BOT_TOKEN?.trim() && process.env.TELEGRAM_CHAT_ID?.trim()) ||
      process.env.NOTIFY_WEBHOOK_URL?.trim() ||
      process.env.SMTP_URL?.trim(),
  );
}

export async function sendNotification(payload: NotifyPayload): Promise<string[]> {
  const sent: string[] = [];
  const ntfy = process.env.NTFY_URL?.trim();
  if (ntfy) {
    const res = await fetch(ntfy, {
      method: "POST",
      headers: {
        Title: payload.title,
        "Content-Type": "text/plain",
      },
      body: payload.body,
    });
    if (res.ok) sent.push("ntfy");
  }

  const tgToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const tgChat = process.env.TELEGRAM_CHAT_ID?.trim();
  if (tgToken && tgChat) {
    const res = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: tgChat,
        text: `🎅 ${payload.title}\n\n${payload.body}`,
      }),
    });
    if (res.ok) sent.push("telegram");
  }

  const webhook = process.env.NOTIFY_WEBHOOK_URL?.trim();
  if (webhook) {
    const res = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "santa-board",
        title: payload.title,
        body: payload.body,
        email_to: process.env.NOTIFY_EMAIL?.trim() || undefined,
      }),
    });
    if (res.ok) sent.push("webhook");
  }

  // SMTP_URL documented as mailto-style webhook fallback when set without dedicated SMTP client
  const smtp = process.env.SMTP_URL?.trim();
  if (smtp && process.env.NOTIFY_EMAIL?.trim() && !webhook) {
    const res = await fetch(smtp, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: process.env.NOTIFY_EMAIL.trim(),
        subject: payload.title,
        text: payload.body,
      }),
    });
    if (res.ok) sent.push("email");
  }

  return sent;
}

export async function notifyStatusChange(opts: {
  title: string;
  status: string;
  actor: string;
}): Promise<void> {
  if (!notificationsConfigured()) return;
  try {
    await sendNotification({
      title: `Santa Board: ${opts.title}`,
      body: `Status → ${opts.status}\nBy: ${opts.actor}`,
    });
  } catch {
    // never break writes on notify failure
  }
}
