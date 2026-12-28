import { HELD, LATE, LATE_MS, TOKEN_WAIT_MS } from "../../lib/site/form-guard-html.ts";

/**
 * A press on Send before the contact form is ready, handled as on the current site (lib/site/form-guard-html.ts, same
 * words and times): it is kept and sent once, as soon as it can be, and a line above the button says so. After 15
 * seconds that line gives the phone number.
 */

/** ContactForm fires this on its <form> when it has taken over from the browser. */
export const FORM_READY = "ttr-form-ready";

/**
 * Until then this script holds the press; the browser would leave the page and lose the message. It is printed just
 * before the form, so no press comes before it. Plain old JavaScript: it is not compiled.
 */
export const EARLY_PRESS_SCRIPT = `(function(){
var ready=false,held=null,late;
addEventListener('submit',function(e){
var form=e.target;
if(ready||!form.hasAttribute('data-keep-press'))return;
e.preventDefault();e.stopImmediatePropagation();
if(held)return;
held=form;
var note=form.querySelector('.form-note');
note.textContent=${JSON.stringify(HELD)};
note.scrollIntoView({block:'nearest'});
late=setTimeout(function(){note.textContent=${JSON.stringify(LATE)}},${LATE_MS})
},true);
addEventListener('${FORM_READY}',function(){
var form=held;
ready=true;held=null;
if(!form)return;
clearTimeout(late);
form.querySelector('.form-note').textContent='';
form.querySelector('[type=submit]').click()
})
})()`;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The form's token, once it is old enough for the server to accept it. Empty if there is none: the server then answers what to do. */
export async function ripeToken(): Promise<string> {
  for (let tries = 1; ; tries++) {
    try {
      const { token } = (await (await fetch("/api/form-token/", { cache: "no-store" })).json()) as { token: string | null };
      if (token) await wait(TOKEN_WAIT_MS);
      return token || "";
    } catch {
      if (tries === 5) return "";
      await wait(2000 * tries);
    }
  }
}
