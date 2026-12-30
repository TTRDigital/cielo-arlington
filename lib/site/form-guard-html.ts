export const PHONE = "(571) 728-2444";

/** The guest's connection dropped, or the site answered with something else than JSON (a crash, a timeout). */
export const NO_ANSWER = `Sorry, your message may not have been sent. Please try again, or call us at ${PHONE}.`;
/** Send was pressed before the page was ready: at once, and after LATE_MS. */
export const HELD = "Sending your message. Please keep this page open.";
export const LATE = `Your message has not been sent yet. We are still trying. To reach us now, please call ${PHONE}.`;
export const NO_SCRIPT = `This form needs JavaScript, which is off in your browser. Please call us at ${PHONE}.`;
const LATE_MS = 15_000;
/** The server refuses a token younger than MIN_SECONDS (lib/form-guard.ts, 3). Half a second more for clocks that differ. */
export const TOKEN_WAIT_MS = 3500;

/**
 * Takes one thing out of every Fluent Forms form: the number pattern (data-mask) of the phone field. The plugin fits
 * whatever is typed to "(000) 000-0000", so +1 571-555-0123 became (157) 155-5012, and numbers from abroad and
 * extensions were cut. Without it a number stays as the guest typed it.
 *
 * And adds what the plugin doesn't have:
 *
 * - The invisible parts of the form protection (lib/form-guard.ts): a honeypot input people never see and a token
 *   input, filled by a small script as the page loads. Both are inside the <form>, so Fluent Forms sends them
 *   with the other fields.
 * - Where the visit came from (TTR-6106): two hidden inputs, ttr_r (the visit's first referrer) and ttr_u (its landing address, with
 *   any utm and gclid codes), filled by ATTRIBUTION_SCRIPT (in every page's head) from the first page of the visit. The server hands them to TTR OS.
 * - data-ttr-skip, which keeps the TTR OS tracker, if it is ever put on the site, from sending a second copy: the
 *   server hands every message over (lib/ttr-os.ts).
 * - A press on Send is kept until the form is ready: the plugin has started (it marks the form with "ff-form-loaded")
 *   and the token is old enough to be accepted. Then the button is pressed again, once, with what the fields hold by
 *   then. Meanwhile a line under the form says so, and after 15 seconds it gives the phone number.
 * - The phone number in place of the button for guests without JavaScript.
 * - A text for Fluent Forms to show when the site gives no proper answer. The plugin fires
 *   "fluentform_submission_failed" just before it prints the answer's text, which would be nothing or
 *   "Internal Server Error".
 */
const FORM = /(<form\b[^>]*\bclass="[^"]*\bfrm-fluent-form\b[^"]*"[^>]*)>([\s\S]*?)<\/form>/g;
const MASK = / data-mask="[^"]*"/g;
const FIELDS =
  '<input type="hidden" name="ttr_ft" value="">' +
  '<input type="hidden" name="ttr_r" value=""><input type="hidden" name="ttr_u" value="">' +
  '<div style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden" aria-hidden="true">' +
  '<input type="text" name="website_url" value="" tabindex="-1" autocomplete="off"></div>';
const NOTES =
  '<div class="ttr-form-note" role="alert"></div>' +
  `<noscript class="ttr-form-note"><style>.frm-fluent-form [type=submit]{display:none!important}</style><p>${NO_SCRIPT}</p></noscript>`;

/**
 * Runs before the fields are on the page, so no press comes before it. That is also why the token is filled in again
 * once the whole page is there. Plain old JavaScript: it is not compiled.
 */
export const FORM_SCRIPT = `(function(){
var tries=0,value='',tokenReady=0,held=false;
function fill(){document.querySelectorAll('input[name=ttr_ft]').forEach(function(i){i.value=value})}
function token(){fetch('/api/form-token/',{cache:'no-store',credentials:'same-origin'})
.then(function(r){return r.json()}).then(function(j){
if(!j||!j.token){tokenReady=tokenReady||1;return}
value=j.token;fill();tokenReady=Date.now()+${TOKEN_WAIT_MS}})
.catch(function(){if(tries++<4)setTimeout(token,2000*tries);else tokenReady=tokenReady||1})}
token();document.addEventListener('DOMContentLoaded',fill);
setInterval(token,5400000);
function ready(form){return form.classList.contains('ff-form-loaded')&&tokenReady&&Date.now()>=tokenReady}
addEventListener('submit',function(e){
var form=e.target;
if(!form.classList.contains('frm-fluent-form')||ready(form))return;
e.preventDefault();e.stopImmediatePropagation();
if(held)return;
held=true;
var note=form.querySelector('.ttr-form-note');
note.textContent=${JSON.stringify(HELD)};
note.scrollIntoView({block:'nearest'});
var late=setTimeout(function(){note.textContent=${JSON.stringify(LATE)}},${LATE_MS});
var check=setInterval(function(){
if(!ready(form))return;
clearInterval(check);clearTimeout(late);held=false;note.textContent='';
form.querySelector('[type=submit]').click()},200)
},true);
document.addEventListener('fluentform_submission_failed',function(e){var r=e.detail&&e.detail.response,j=r&&r.responseJSON;
if(r&&!(j&&(j.errors||j.data)))r.responseText=${JSON.stringify(NO_ANSWER)}})
})()`;

/**
 * Where the visit came from (TTR-6106): the first page of the visit keeps its referrer and address in the tab's session storage; a later
 * page with new campaign codes (utm_*, gclid, fbclid) starts again from there. The form's ttr_r and ttr_u get them. Without storage, the
 * page's own referrer and address. Plain old JavaScript: it is not compiled.
 */
export const ATTRIBUTION_SCRIPT = `(function(){
var at={r:document.referrer||'',u:location.href};
try{var ss=sessionStorage,old=ss.getItem('cielo_visit'),codes=/[?&](utm_[a-z]+|gclid|fbclid|gbraid|wbraid)=/i.test(location.search);
if(old&&!codes)at=JSON.parse(old)||at;else ss.setItem('cielo_visit',JSON.stringify(at))}catch(e){}
function fill(){document.querySelectorAll('input[name=ttr_r]').forEach(function(i){i.value=String(at.r||'').slice(0,1000)});
document.querySelectorAll('input[name=ttr_u]').forEach(function(i){i.value=String(at.u||'').slice(0,1000)})}
fill();document.addEventListener('DOMContentLoaded',fill)
})()`;

export function withFormGuard(html: string) {
  // Every page notes where the visit came from (most first pages have no form); the form script goes in once, at the start of the first form.
  const visit = `<script id="ttr-form-visit">${ATTRIBUTION_SCRIPT}</script>`;
  if (html.includes("</head>") && !html.includes('id="ttr-form-visit"')) html = html.replace("</head>", `${visit}\n</head>`);
  let script = `<script id="ttr-form-guard">${FORM_SCRIPT}</script>`;
  return html.replace(FORM, (_, tag: string, inside: string) => {
    const form = `${tag} data-ttr-skip>${script}${FIELDS}${inside.replace(MASK, "")}${NOTES}</form>`;
    script = "";
    return form;
  });
}
