// Finding who a message goes to when a customer has many people (v1.17.0): a property manager with a few hundred
// tenants had a chip for every one. Past MANY, the To line shows who's picked and a box to find anyone else.

export const MANY = 8;

// People type "S Thompson Ave" for "South Thompson Avenue", so direction and street-type words don't have to match.
const SMALL = new Set(("n s e w ne nw se sw north south east west northeast northwest southeast southwest st street ave avenue rd road dr drive "
  + "pl place ct court ln lane blvd boulevard way hwy highway cir circle ter terrace pkwy parkway apt unit").split(" "));
const words = (s: string) => s.toLowerCase().replace(/_/g, " ").split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Whether what's typed finds this text: every word typed starts a word in it ("921 ald" finds "921 North Alder
 *  Street"), or it's four or more digits of a phone number in it. */
export function finds(typed: string, text: string): boolean {
  const t = words(typed);
  if (!t.length) return true;
  const digits = typed.replace(/\D/g, "");
  if (digits.length >= 4 && /^[\d\s().+-]+$/.test(typed) && text.replace(/[\s().+-]/g, "").includes(digits)) return true;
  const big = t.filter((w) => !SMALL.has(w));
  const hay = words(text);
  return (big.length ? big : t).every((w) => hay.some((h) => h.startsWith(w)));
}
