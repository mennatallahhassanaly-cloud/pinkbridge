// Builds t(key, params) for one language. Works on server and client.
//
//   t("patient.today.hello", { name: "Sara" })      -> "مرحباً، Sara"
//   t("doctor.dashboard.activeMeds", { count: 3 })  -> plural form chosen by Intl.PluralRules
//
// Every inserted value (names, medication names, doses, times, reasons) is
// wrapped in Unicode bidi isolates (U+2068 ... U+2069), so a Latin medication
// name inside an Arabic sentence, or an Arabic name inside an English one,
// keeps its own direction and never reorders the surrounding words.
//
// A missing key returns the key itself, so it is easy to spot in testing;
// `npm run check:i18n` fails the build before that can reach users.
const FSI = "\u2068";
const PDI = "\u2069";

export function createTranslator(locale, dict) {
  const plural = new Intl.PluralRules(locale);

  function lookup(key) {
    return key.split(".").reduce((node, part) => (node == null ? undefined : node[part]), dict);
  }

  return function t(key, params = {}) {
    let value = lookup(key);
    if (value && typeof value === "object" && "count" in params) {
      value = value[plural.select(Number(params.count))] ?? value.other;
    }
    if (typeof value !== "string") return key;
    return value.replace(/\{(\w+)\}/g, (match, name) =>
      params[name] === undefined || params[name] === null ? match : FSI + String(params[name]) + PDI
    );
  };
}

// Wraps a value in bidi isolates for use inside joined text, e.g.
// [isolate(name), isolate(email)].join(" · ") keeps each part in its own direction.
export function isolate(value) {
  return FSI + String(value ?? "") + PDI;
}
