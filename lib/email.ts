// Emails the site sends: welcome, plan confirmation, password reset.
//
// Sent through Resend (https://resend.com) over plain HTTPS, so there's no
// extra library. If RESEND_API_KEY isn't set, or Resend is down, sending just
// logs and carries on: an email problem must never stop someone signing up,
// paying, or resetting a password in the browser.

import { isLiveSite } from "@/lib/env";

const FROM = process.env.EMAIL_FROM ?? "Activity Central <support@activitycentral.co.uk>";
const REPLY_TO = process.env.EMAIL_REPLY_TO ?? "support@activitycentral.co.uk";

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "https://activitycentral.co.uk").replace(/\/$/, "");
}

// Names are typed by customers (e.g. a care home's name), so anything put into
// an email's HTML goes through this first.
function esc(text: string) {
  return text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

type Message = {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  headers?: Record<string, string>;
  attachments?: { filename: string; content: string }[]; // content is base64
};

export async function sendEmail(message: Message): Promise<boolean> {
  // A test build shares the live customer list, so it only ever emails the admin's own address.
  if (!isLiveSite() && message.to.toLowerCase() !== (process.env.ADMIN_EMAIL ?? "").toLowerCase()) {
    console.warn(`Email not sent (test build): "${message.subject}"`);
    return true;
  }
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn(`Email not sent (RESEND_API_KEY isn't set): "${message.subject}"`);
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: FROM,
        reply_to: message.replyTo ?? REPLY_TO,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
        ...(message.headers ? { headers: message.headers } : {}),
        ...(message.attachments ? { attachments: message.attachments } : {}),
      }),
    });
    if (!res.ok) {
      console.error("Email send failed:", res.status, await res.text().catch(() => ""));
      return false;
    }
    return true;
  } catch (err) {
    console.error("Email send failed:", err);
    return false;
  }
}

// The shared look: a dark navy band with the logo, then plain white, no box.
const NAVY = "#1D2B3A";

function layout(title: string, bodyHtml: string, footerExtraHtml = "") {
  const logo = `${siteUrl()}/email-logo.png`;
  return `<!doctype html><html><head><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"></head><body style="margin:0;padding:0;background:#FFFFFF;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFFFFF;">
<tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#FFFFFF;">
<tr><td align="center" bgcolor="${NAVY}" style="background:${NAVY};padding:26px 24px;">
<img src="${logo}" width="76" alt="" style="display:block;margin:0 auto;background:#FFFFFF;border-radius:50%;padding:8px;width:76px;height:auto;">
<div style="font-family:Georgia,'Times New Roman',serif;font-size:20px;color:#FFFFFF;margin-top:10px;">Activity Central</div>
</td></tr>
<tr><td style="padding:28px 36px 24px;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#1D2B3A;">
<h1 style="margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-size:26px;font-weight:normal;color:#1D2B3A;">${title}</h1>
${bodyHtml}
</td></tr>
<tr><td style="padding:18px 36px 28px;border-top:1px solid #E3E6EA;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#6A7785;">
Questions? Just reply to this email or write to <a href="mailto:support@activitycentral.co.uk" style="color:${NAVY};">support@activitycentral.co.uk</a>.${footerExtraHtml}
</td></tr>
</table></td></tr></table></body></html>`;
}

function button(href: string, label: string) {
  return `<p style="margin:22px 0;"><a href="${href}" style="display:inline-block;background:${NAVY};color:#FFFFFF;text-decoration:none;font-weight:bold;padding:13px 26px;border-radius:6px;">${label}</a></p>`;
}

export function welcomeEmail(to: string, name: string | null): Message {
  const hello = name ? `Hello ${esc(name)},` : "Hello,";
  const pricing = `${siteUrl()}/pricing`;
  const samples = `${siteUrl()}/#samples`;
  return {
    to,
    subject: "Welcome to Activity Central",
    html: layout(
      "Welcome to Activity Central",
      `<p>${hello}</p>
<p>Thanks for creating your account. There's one step left to unlock the activities: choose a plan.</p>
${button(pricing, "Choose your plan")}
<p>If you'd like another look first, you can <a href="${samples}" style="color:#1D2B3A;">try the free samples</a> on our website any time, no payment needed.</p>`
    ),
    text: `${name ? `Hello ${name},` : "Hello,"}

Thanks for creating your Activity Central account. There's one step left to unlock the activities: choose a plan.

Choose your plan: ${pricing}

If you'd like another look first, try the free samples any time: ${samples}

Questions? Reply to this email or write to support@activitycentral.co.uk.`,
  };
}

export function planConfirmationEmail(to: string, name: string | null, plan: "standard" | "premium" | null): Message {
  const label = plan === "premium" ? "Premium" : plan === "standard" ? "Standard" : null;
  const dashboard = `${siteUrl()}/dashboard`;
  const hello = name ? `Hello ${esc(name)},` : "Hello,";
  const planLine = label ? `You're now on the <b>${label}</b> plan.` : "Your subscription is now active.";
  const detail =
    plan === "premium"
      ? "That includes every category, large print sheets, the Holidays &amp; Celebrations calendar and playing puzzles and games on screen."
      : plan === "standard"
      ? "That includes every category except the three Premium-only ones, with every sheet ready to download and print."
      : "";
  return {
    to,
    subject: label ? `You're on the ${label} plan` : "Your Activity Central subscription is active",
    html: layout(
      "Thank you, you're all set",
      `<p>${hello}</p>
<p>${planLine} ${detail}</p>
${button(dashboard, "Go to your activities")}
<p>Stripe, our payment provider, sends your receipt separately. You can change your plan, update your card or cancel any time from the <b>Manage subscription</b> button on your dashboard.</p>`
    ),
    text: `${name ? `Hello ${name},` : "Hello,"}

${label ? `You're now on the ${label} plan.` : "Your subscription is now active."} ${detail.replace(/&amp;/g, "&")}

Go to your activities: ${dashboard}

Stripe, our payment provider, sends your receipt separately. You can change your plan, update your card or cancel any time from the "Manage subscription" button on your dashboard.

Questions? Reply to this email or write to support@activitycentral.co.uk.`,
  };
}

export function passwordResetEmail(to: string, name: string | null, link: string): Message {
  const hello = name ? `Hello ${esc(name)},` : "Hello,";
  return {
    to,
    subject: "Reset your Activity Central password",
    html: layout(
      "Reset your password",
      `<p>${hello}</p>
<p>We got a request to reset the password on this account. Use the button below to choose a new one. The link works once and expires in 1 hour.</p>
${button(link, "Choose a new password")}
<p>If you didn't ask for this, you can ignore this email: your password stays as it is.</p>`
    ),
    text: `${name ? `Hello ${name},` : "Hello,"}

We got a request to reset the password on this account. Use this link to choose a new one. It works once and expires in 1 hour:

${link}

If you didn't ask for this, you can ignore this email: your password stays as it is.

Questions? Reply to this email or write to support@activitycentral.co.uk.`,
  };
}

// Sent to an address someone asked to stop our emails to, so the owner of the address confirms it is really them.
export function stopConfirmEmail(to: string, link: string): Message {
  return {
    to,
    subject: "Please confirm: stop emails from Activity Central",
    html: layout(
      "Confirm you want to stop our emails",
      `<p>Hello,</p>
<p>Someone asked us to stop emailing this address. To confirm it was you, press the button below. The link works for 48 hours.</p>
${button(link, "Yes, stop emailing me")}
<p>If it wasn't you, ignore this email: nothing changes and you'll carry on hearing from us as before.</p>`
    ),
    text: `Hello,

Someone asked us to stop emailing this address. To confirm it was you, use this link. It works for 48 hours:

${link}

If it wasn't you, ignore this email: nothing changes and you'll carry on hearing from us as before.

Questions? Reply to this email or write to support@activitycentral.co.uk.`,
  };
}

// Goes to the support inbox, with Reply set to the customer so answering it in
// Gmail goes straight back to them.
export function supportMessageEmail(input: {
  name: string;
  email: string;
  message: string;
  account: string | null;
  kind?: "support" | "suggestion";
}): Message {
  const { name, email, message, account } = input;
  const label = input.kind === "suggestion" ? "Suggestion" : "Support message";
  const accountLine = account ? `Logged-in account: ${account}` : "Not logged in";
  return {
    to: "support@activitycentral.co.uk",
    replyTo: email,
    subject: `${label} from ${name.replace(/[\r\n]+/g, " ")}`,
    html: layout(
      `New ${label.toLowerCase()}`,
      `<p><b>From:</b> ${esc(name)} &lt;${esc(email)}&gt;<br><b>${esc(accountLine)}</b></p>
<p style="white-space:pre-wrap;background:#F2F4F6;border-radius:6px;padding:14px;">${esc(message)}</p>
<p style="font-size:13px;color:#8A8371;">Press Reply to answer ${esc(name)} directly.</p>`
    ),
    text: `From: ${name} <${email}>
${accountLine}

${message}

Press Reply to answer ${name} directly.`,
  };
}

export function unsubscribeUrl(token: string) {
  return `${siteUrl()}/unsubscribe?t=${token}`;
}

// A promotional email (news, new activities, offers) to someone on the mailing
// list. Always carries an unsubscribe link in the footer and the one-click
// unsubscribe headers Gmail and Outlook look for. `bodyHtml` is trusted HTML
// that we write ourselves, never customer-typed text.
export function promotionalEmail(
  contact: { email: string; name: string | null; unsubscribeToken: string },
  subject: string,
  bodyHtml: string,
  bodyText: string
): Message {
  const link = unsubscribeUrl(contact.unsubscribeToken);
  return {
    to: contact.email,
    subject,
    html: layout(
      esc(subject),
      bodyHtml,
      `<br><br>You're getting this because you asked for updates from Activity Central. <a href="${link}" style="color:#1D2B3A;">Unsubscribe</a> any time.`
    ),
    text: `${bodyText}

You're getting this because you asked for updates from Activity Central. Unsubscribe any time: ${link}`,
    headers: {
      "List-Unsubscribe": `<${link}>, <mailto:support@activitycentral.co.uk?subject=Unsubscribe>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}

// A completed questionnaire, sent to the home's own address. The answers are in
// the attached PDF (made by lib/formPdf.ts); the message itself just says one
// has arrived, so the answers aren't repeated in the email body.
export function formSubmissionEmail(input: {
  to: string;
  formTitle: string;
  homeName: string | null;
  receivedOn: string;
  pdf: { filename: string; base64: string };
}): Message {
  const { to, formTitle, homeName, receivedOn, pdf } = input;
  return {
    to,
    subject: `New response: ${formTitle}`,
    html: layout(
      esc(formTitle),
      `<p style="margin:0 0 10px;">A new response was submitted online${homeName ? ` for ${esc(homeName)}` : ""} on ${esc(receivedOn)}.</p>
<p style="margin:0;">The answers are in the attached PDF: <b>${esc(pdf.filename)}</b>.</p>`
    ),
    text: `A new response to "${formTitle}" was submitted online${homeName ? ` for ${homeName}` : ""} on ${receivedOn}.\n\nThe answers are in the attached PDF: ${pdf.filename}.`,
    attachments: [{ filename: pdf.filename, content: pdf.base64 }],
  };
}

// To a care home's manager: face-to-face training that runs out within two months.
export function trainingDueEmail(to: string, lines: string[]): Message {
  const page = `${siteUrl()}/dashboard/training`;
  return {
    to,
    subject: "Training due soon",
    html: layout(
      "Training due soon",
      `<p>Please arrange a refresher for:</p><ul>${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>${button(page, "Open the training matrix")}`
    ),
    text: `Training due soon. Please arrange a refresher for:\n\n${lines.map((l) => `- ${l}`).join("\n")}\n\n${page}`,
  };
}

// To a new member of care home staff: choose your own password.
export function staffInviteEmail(to: string, name: string, homeName: string, link: string, days: number): Message {
  return {
    to,
    subject: `Your ${homeName} login for Activity Central`,
    html: layout(
      "Choose your password",
      `<p>${name ? `Hello ${esc(name)},` : "Hello,"}</p><p>An account has been made for you at ${esc(homeName)}. Press the button to choose your own password, then log in with this email address.</p>${button(link, "Choose my password")}<p>The link works once and lasts ${days} days.</p>`
    ),
    text: `An account has been made for you at ${homeName} on Activity Central. Choose your own password here (the link works once and lasts ${days} days):\n\n${link}\n\nThen log in with this email address.`,
  };
}
