import { getSite } from "@/lib/site/data";
import { deliverLead } from "@/lib/lead";
import { clientIp, EMAIL, guardSubmission } from "@/lib/form-guard";
import { PHONE } from "@/lib/site/form-guard-html";
import formFields from "@/content/form-fields.json";

/**
 * The contact form (Fluent Forms, form 3) posts here exactly as it posted to
 * WordPress' admin-ajax.php: action=fluentform_submit, form_id, and the fields
 * serialized in "data". The answer has Fluent Forms' own JSON shape, so the
 * plugin's script (form-submission.js, unchanged) shows the success message or
 * the field errors as before:
 *
 *   200 {"success":true,"data":{"insert_id":1,"result":{"redirectTo":"samePage","message":"...","action":"hide_form"},"error":"","iframe":""}}
 *   200 {"success":true,"data":{"result":{"redirectUrl":"...","message":"..."}}}   when a thank-you page is set
 *   423 {"errors":{"email":{"required":"This field is required"}}}                  validation
 *
 * The success message (or thank-you page) is in Site settings > Forms.
 */

export const dynamic = "force-dynamic";
/** Each destination may be tried twice, for 8 seconds at a time. The guest must hear the answer. */
export const maxDuration = 60;

type Rule = { value?: boolean; message?: string };
type FormDef = { name: string; fields: Record<string, string>; rules?: Record<string, Record<string, Rule>> };
const FORMS = formFields as Record<string, FormDef>;

export async function POST(req: Request) {
  let body: URLSearchParams;
  try {
    body = new URLSearchParams(await req.text());
  } catch {
    return new Response("0", { status: 400 });
  }
  // WordPress answers "0" (400) to an action it does not know.
  if (body.get("action") !== "fluentform_submit") return new Response("0", { status: 400 });

  const formId = String(body.get("form_id") || "");
  const def = FORMS[formId];
  if (!def) return Response.json({ errors: { restricted: ["Sorry, this form is not available."] } }, { status: 423 });
  const data = new URLSearchParams(body.get("data") || "");
  const raw = (name: string) => (data.getAll(name).join(", ") || "").trim();

  // Fluent Forms' own validation (rules printed with the form), answered in its format.
  const errors: Record<string, Record<string, string>> = {};
  for (const [name, rules] of Object.entries(def.rules || {})) {
    if (!(name in def.fields)) continue;
    const value = raw(name);
    if (rules.required?.value && !value) errors[name] = { required: rules.required.message || "This field is required" };
    else if (rules.email?.value && value && !EMAIL.test(value)) errors[name] = { email: rules.email.message || "This field must contain a valid email" };
  }
  if (Object.keys(errors).length) return Response.json({ errors }, { status: 423 });

  // Field names (names[first_name], input_mask) become their labels (Full Name, Phone Number) for the CRM and the email.
  const fields: Record<string, string> = {};
  for (const [name, label] of Object.entries(def.fields)) {
    const value = raw(name);
    if (value) fields[label] = value;
  }
  const origin = new URL(req.url).origin;
  const referer = data.get("_wp_http_referer") || "";
  const page = req.headers.get("referer") || (referer.startsWith("/") ? origin + referer : "");

  const { settings } = await getSite();
  const setting = (settings.forms || []).find((f) => f.formKey === formId);
  const formName = setting?.name || def.name || `Form ${formId}`;
  const message = setting?.message || "Thank you for your message. We will get in touch with you shortly";
  /** The thank-you of Site settings, or `notice` in its place. */
  const success = (notice?: string) =>
    Response.json({
      success: true,
      data: {
        insert_id: Math.floor(Date.now() / 1000),
        result: setting?.redirect && !notice ? { redirectUrl: new URL(setting.redirect, origin).toString(), message } : { redirectTo: "samePage", message: notice || message, action: "hide_form" },
        error: "",
        iframe: "",
      },
    });

  // Spam protection (lib/form-guard.ts). The filter can be wrong, so a stopped message is never answered
  // with "thank you": the sender is told that it was not sent, and how to reach the restaurant.
  const ip = clientIp(req.headers);
  const verdict = guardSubmission({ fields, honeypot: raw("website_url"), token: raw("ttr_ft"), ip, form: formName });
  if (verdict?.action === "block") {
    // A fresh page helps only when the form's token was the reason.
    const retry = ["no_token", "bad_token", "too_fast"].includes(verdict.reason) ? ", or reload this page and try again" : "";
    return Response.json({ errors: { restricted: [`Sorry, your message was not sent. Please call us at ${PHONE}${retry}.`] } }, { status: 423 });
  }

  const delivered = await deliverLead({ form: formName, fields, page, referrer: raw("ttr_r"), landing: raw("ttr_u"), possibleSpam: verdict?.action === "mark", tag: setting?.tag, emailTo: setting?.emailTo, emailFrom: setting?.emailFrom, ip, userAgent: req.headers.get("user-agent") || "" });
  // A "[TEST]" submission (lib/lead.ts) is told what happened at each destination. The plugin shows the text as HTML.
  const report = delivered.detail.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  if (delivered.test) {
    console.log("[lead] test delivery:", delivered.detail);
    return delivered.ok ? success(`Test complete. ${report}`) : Response.json({ errors: { restricted: [`Test: something is not set up or failed. ${report}`] } }, { status: 423 });
  }
  if (!delivered.ok) return Response.json({ errors: { restricted: [`Something went wrong and your message was not sent. Please call us at ${PHONE}.`] } }, { status: 423 });
  // TTR OS or the CRM has the message, but nobody was emailed: no plain thank-you, and no reason to send it twice.
  if (delivered.emailFailed) return success(`We have your message, but it may take us longer than usual to see it. There is no need to send it again. If you need an answer soon, please call us at ${PHONE}.`);
  return success();
}

/** WordPress answers a plain "0" (400) to a GET without an action. */
export function GET() {
  return new Response("0", { status: 400, headers: { "X-Form-Handler": "5" } });
}
