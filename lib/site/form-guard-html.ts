export const PHONE = "(571) 728-2444";

/** The guest's connection dropped, or the site answered with something else than JSON (a crash, a timeout). */
export const NO_ANSWER = `Sorry, your message may not have been sent. Please try again, or call us at ${PHONE}.`;

/**
 * Adds the invisible parts of the form protection (lib/form-guard.ts) to every Fluent Forms form:
 * a honeypot input people never see and a token input filled by a small script after the page loads.
 * Both are inside the <form>, so Fluent Forms sends them with the other fields.
 * data-ttr-skip keeps the TTR OS tracker, if it is ever put on the site, from sending a second copy: the
 * server hands every message over (lib/ttr-os.ts).
 *
 * The script also gives Fluent Forms a text to show when the site gives no proper answer. The plugin fires
 * this event just before it prints the answer's text, which would be nothing or "Internal Server Error".
 */
const FORM = /(<form\b[^>]*\bclass="[^"]*\bfrm-fluent-form\b[^"]*"[^>]*)>/g;
const FIELDS =
  '<input type="hidden" name="ttr_ft" value="">' +
  '<div style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden" aria-hidden="true">' +
  '<input type="text" name="website_url" value="" tabindex="-1" autocomplete="off"></div>';

const SCRIPT =
  "<script id=\"ttr-form-guard\">(function(){var t=0;function f(){fetch('/api/form-token/',{cache:'no-store',credentials:'same-origin'})" +
  ".then(function(r){return r.json()}).then(function(j){if(!j||!j.token)return;" +
  "document.querySelectorAll('input[name=ttr_ft]').forEach(function(i){i.value=j.token})})" +
  ".catch(function(){if(t++<4)setTimeout(f,2000*t)})}" +
  "if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',f);else f();" +
  "setInterval(f,5400000);" +
  "document.addEventListener('fluentform_submission_failed',function(e){var r=e.detail&&e.detail.response,j=r&&r.responseJSON;" +
  `if(r&&!(j&&(j.errors||j.data)))r.responseText=${JSON.stringify(NO_ANSWER)}})})()</script>`;

export function withFormGuard(html: string) {
  FORM.lastIndex = 0;
  if (!FORM.test(html)) return html;
  FORM.lastIndex = 0;
  return html.replace(FORM, `$1 data-ttr-skip>${FIELDS}`).replace("</body>", `${SCRIPT}</body>`);
}
