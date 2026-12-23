import { getSite } from "@/lib/site/data";
import { deliverLead } from "@/lib/lead";
import { clientIp, guardSubmission } from "@/lib/form-guard";
import { sendToTtrOs } from "@/lib/ttr-os";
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

type Rule = { value?: boolean; message?: string };
type FormDef = { name: string; fields: Record<string, string>; rules?: Record<string, Record<string, Rule>> };
const FORMS = formFields as Record<string, FormDef>;

const PHONE = "(571) 728-2444";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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
  const success = () =>
    Response.json({
      success: true,
      data: {
        insert_id: Math.floor(Date.now() / 1000),
        result: setting?.redirect ? { redirectUrl: new URL(setting.redirect, origin).toString(), message } : { redirectTo: "samePage", message, action: "hide_form" },
        error: "",
        iframe: "",
      },
    });

  // Invisible spam protection (lib/form-guard.ts). A blocked submission gets the normal success answer,
  // is not delivered and is logged, so a bot learns nothing.
  const blocked = guardSubmission({ fields, honeypot: raw("website_url"), token: raw("ttr_ft"), ip: clientIp(req.headers), form: formName });
  if (blocked) return success();

  // Two destinations at once: the restaurant's email (lib/lead.ts) and TTR OS, where it becomes a lead (lib/ttr-os.ts).
  // The visitor is told it was sent when either one took it; only when both failed are they asked to call.
  const [delivered, os] = await Promise.all([
    deliverLead({ form: formName, fields, page, tag: setting?.tag, emailTo: setting?.emailTo, emailFrom: setting?.emailFrom }),
    sendToTtrOs({ form: formName, fields, page, ip: clientIp(req.headers), userAgent: req.headers.get("user-agent") || "" }),
  ]);
  if (!os.ok) console.error("[lead] TTR OS:", os.detail);
  if (!delivered.ok && os.ok) console.error("[lead] email not sent, lead saved in TTR OS:", delivered.detail);
  if (!delivered.ok && (!os.ok || delivered.test)) {
    // A "[TEST]" submission (lib/lead.ts) is told why; visitors are asked to call.
    const why = delivered.test ? ` (${delivered.detail})` : "";
    return Response.json({ errors: { restricted: [`Something went wrong and your message was not sent. Please call us at ${PHONE}.${why}`] } }, { status: 423 });
  }
  if (delivered.test) console.log("[lead] test delivery:", delivered.detail, "|", os.detail);
  return success();
}

/** WordPress answers a plain "0" (400) to a GET without an action. */
export function GET() {
  return new Response("0", { status: 400, headers: { "X-Form-Handler": "5" } });
}
