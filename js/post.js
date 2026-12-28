// The forms send to a Google Apps Script, which keeps a row in a Google Sheet and tells CyqleLabs by email.
const SERVICE = 'https://script.google.com/macros/s/AKfycbxUSCLKivOgODWU9QF1TipIuA8LYrTDIX6R3gpnz5p8I9TfW6zu-wlJV901y3AfbVDs/exec';
export const MAIL = 'cyqlelabs@gmail.com';

/** Adds an entry to the sheet. Rejects unless the sheet says that it has it. */
export async function send(entry) {
  // A string body goes out as plain text. A JSON content type would make the browser ask first, which Apps Script cannot answer.
  const answer = await fetch(SERVICE, { method: 'POST', body: JSON.stringify(entry), signal: AbortSignal.timeout(25000) });
  const { ok, error } = await answer.json();
  if (!ok) throw new Error(error);
}
