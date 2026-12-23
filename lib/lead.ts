import "server-only";

/**
 * Delivers a website form submission:
 * - GHL_WEBHOOK_URL: GoHighLevel inbound webhook (flat JSON)
 * - POSTMARK_SERVER_TOKEN + LEAD_EMAIL_TO + LEAD_EMAIL_FROM: email notification through Postmark
 * - RESEND_API_KEY + LEAD_EMAIL_TO (+ LEAD_EMAIL_FROM): email notification through Resend
 */

/**
 * Destinations come from the environment only (the repository may be public):
 * no webhook URL, key or address is ever written in the code.
 */

export type Lead = {
  form: string;
  fields: Record<string, string>;
  page: string;
  tag?: string;
  /** The spam filter was not sure (lib/form-guard.ts): delivered as usual, but marked. */
  possibleSpam?: boolean;
  /** Who is emailed (Site settings > Forms > Send submissions to). LEAD_EMAIL_TO, when set, wins. */
  emailTo?: string[];
  /** Sender shown on the email (Site settings > Forms). LEAD_EMAIL_FROM, when set, wins. */
  emailFrom?: string;
};

/** ok: at least one destination took it. emailFailed: the CRM took it, but no email went out. */
export type Delivery = { ok: boolean; emailFailed: boolean; test: boolean; detail: string };

function clean(v: string | undefined) {
  return v?.trim().replace(/^["']|["']$/g, "").trim() || "";
}

async function post(url: string, init: RequestInit) {
  let last: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(8000), cache: "no-store" });
      if (res.ok) return;
      last = new Error(`${url} answered ${res.status}: ${(await res.text().catch(() => "")).slice(0, 300)}`);
      if (res.status !== 429 && res.status < 500) break;
    } catch (err) {
      last = err;
    }
    await new Promise((r) => setTimeout(r, 600));
  }
  throw last;
}

/** One short line for the subject: a script can send line breaks or pages of text as a name. */
function subjectName(name: string) {
  const line = [...name.replace(/[\s\p{Cc}]+/gu, " ").trim()];
  return line.length > 80 ? `${line.slice(0, 79).join("")}…` : line.join("");
}

function phoneE164(raw = "") {
  const d = raw.replace(/\D/g, "");
  if (d.length === 10) return `+1${d}`;
  if (d.length === 11 && d.startsWith("1")) return `+${d}`;
  return raw.trim();
}

/** First field whose label matches (and does not match `not`). */
function pick(fields: Record<string, string>, re: RegExp, not?: RegExp) {
  const key = Object.keys(fields).find((k) => re.test(k) && !not?.test(k));
  return key ? fields[key] : "";
}

export async function deliverLead(lead: Lead): Promise<Delivery> {
  const f = lead.fields;
  const name = pick(f, /^(full )?name$/i) || f.name || "";
  const phone = pick(f, /phone/i);
  const email = pick(f, /e-?mail/i);
  // "Email Address" is an email, not a street address.
  const address = pick(f, /address/i, /e-?mail/i);
  const zip = pick(f, /zip|postal/i);
  const service = pick(f, /service|treatment/i);
  const [first, ...rest] = name.trim().split(/\s+/);
  const tasks: Promise<void>[] = [];
  const emails: Promise<void>[] = [];

  // Test mode: a message starting with "[TEST]" from the agency's own address goes to that address
  // only (not to the restaurant, not to the CRM), so delivery can be checked without bothering anyone.
  const testDomains = (clean(process.env.LEAD_TEST_DOMAINS) || "ttrdigitalmarketing.com").toLowerCase().split(/[,\s]+/).filter(Boolean);
  const test = /^\s*\[TEST\]/i.test(pick(f, /message|comment|question/i)) && testDomains.includes(email.toLowerCase().split("@")[1] || "");

  const webhook = clean(process.env.GHL_WEBHOOK_URL);
  if (!test && /^https?:\/\//.test(webhook)) {
    tasks.push(
      post(webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "Website form",
          form: lead.form,
          tags: ["website-lead", ...(lead.tag ? [lead.tag] : []), ...(lead.possibleSpam ? ["possible-spam"] : [])],
          submitted_at: new Date().toISOString(),
          name,
          first_name: first || "",
          last_name: rest.join(" "),
          email,
          phone: phoneE164(phone),
          phone_raw: phone,
          address,
          postal_code: zip,
          service_needed: service,
          message: pick(f, /message|comment|question/i),
          page_url: lead.page,
          fields: f,
        }),
      }),
    );
  }

  const to = test
    ? [email]
    : (clean(process.env.LEAD_EMAIL_TO) || (lead.emailTo || []).join(","))
        .split(/[,;\s]+/)
        .filter(Boolean);
  const from = clean(process.env.LEAD_EMAIL_FROM) || clean(lead.emailFrom) || "Cielo Website <website@cieloarlington.com>";
  const subject = `${test ? "[TEST] " : ""}${lead.possibleSpam ? "[Possible spam] " : ""}New ${lead.form || "website"} submission${name ? ` from ${subjectName(name)}` : ""}`;
  const rows = Object.entries(f)
    .map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;vertical-align:top"><b>${esc(k)}</b></td><td>${esc(v).replace(/\n/g, "<br>")}</td></tr>`)
    .join("");
  const note = lead.possibleSpam ? "The website's spam filter was not sure about this message. It may be from a real guest, so please read it." : "";
  const html = `${note && `<p><b>${note}</b></p>`}<p>New submission on <a href="${esc(lead.page)}">${esc(lead.page)}</a></p><table>${rows}</table>`;
  const text = `${note && `${note}\n\n`}New submission on ${lead.page}\n\n${Object.entries(f).map(([k, v]) => `${k}: ${v}`).join("\n")}`;

  // Postmark: the From address must be a verified sender signature or on a verified domain.
  // The token under the names people give it in their host's settings.
  const postmark = clean(process.env.POSTMARK_SERVER_TOKEN || process.env.POSTMARK_API_TOKEN || process.env.POSTMARK_API_KEY || process.env.POSTMARK_TOKEN || process.env.POSTMARK_SERVER_API_TOKEN);
  let sentFrom = from;
  if (postmark && to.length) {
    const send = (sender: string) =>
      post(clean(process.env.POSTMARK_API_URL) || "https://api.postmarkapp.com/email", {
        method: "POST",
        headers: { "X-Postmark-Server-Token": postmark, Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({
          From: sender,
          To: to.join(","),
          ReplyTo: email || undefined,
          Subject: subject,
          HtmlBody: html,
          TextBody: text,
          MessageStream: clean(process.env.POSTMARK_MESSAGE_STREAM) || "outbound",
          Tag: "website-lead",
        }),
      });
    emails.push(
      send(from).catch(async (err) => {
        // Test mode only: if the configured sender is not verified with Postmark, try the tester's own
        // address as sender, to find out whether that domain is the verified one.
        if (!test || !/Sender Signature/i.test(String(err?.message))) throw err;
        sentFrom = `Cielo Website <${email}>`;
        await send(sentFrom).catch((second) => {
          throw new Error(`${err.message} | also tried ${email}: ${second?.message}`);
        });
      }),
    );
  }

  const resendKey = clean(process.env.RESEND_API_KEY);
  if (resendKey && to.length) {
    emails.push(
      post("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: from || "Cielo Website <onboarding@resend.dev>", to, reply_to: email || undefined, subject, html }),
      }),
    );
  }

  if (!tasks.length && !emails.length) {
    const missing = [!postmark && !resendKey && !webhook ? "no Postmark token (POSTMARK_SERVER_TOKEN) in the environment" : "", !to.length ? "no recipients" : ""].filter(Boolean).join("; ");
    console.warn(`[lead] No delivery configured: ${missing}. Lead:`, JSON.stringify({ form: lead.form, fields: lead.fields, page: lead.page }));
    return { ok: false, emailFailed: false, test, detail: `Not configured: ${missing}.` };
  }
  const [results, mailed] = await Promise.all([Promise.allSettled([...tasks, ...emails]), Promise.allSettled(emails)]);
  const failed = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
  for (const r of failed) console.error("[lead] delivery failed", r.reason);
  const ok = failed.length < results.length;
  return { ok, emailFailed: ok && mailed.length > 0 && mailed.every((r) => r.status === "rejected"), test, detail: failed.map((r) => String(r.reason?.message || r.reason)).join(" | ") || `sent from ${sentFrom} to ${to.length} address(es)` };
}

function esc(s: string) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
