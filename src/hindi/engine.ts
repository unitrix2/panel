export type Entry = {
  kind: string;
  english: string;
  hindi: string;
  code: string;
  scope?: string;
  updated?: number;
  pending?: number;
};
export const norm = (v: string) => v.trim().toUpperCase().replace(/\s+/g, " ");
export const stations: Entry[] = `CNB KANPUR CENTRAL कानपुर सेन्ट्रल
CPA KANPUR ANWARGANJ कानपुर अनवरगंज
LKO LUCKNOW लखनऊ
LJN LUCKNOW JN. लखनऊ जं.
NDLS NEW DELHI नई दिल्ली
DLI DELHI दिल्ली
UDN UDHANA Jn. उधना जं.
SGAC SOGARIYA सोगरिया
ANVT ANAND VIHAR TERMINAL आनन्द विहार टर्मिनल
MMCT MUMBAI CENTRAL मुंबई सेंट्रल
BDTS BANDRA TERMINUS बांद्रा टर्मिनस
PRYJ PRAYAGRAJ JN. प्रयागराज जं.
BSB VARANASI JN. वाराणसी जं.
GKP GORAKHPUR गोरखपुर
HWH HOWRAH हावड़ा
AGC AGRA CANTT आगरा छावनी
PNBE PATNA JN. पटना जं.
JP JAIPUR जयपुर
ST SURAT सूरत
ADI AHMEDABAD अहमदाबाद
BPL BHOPAL JN. भोपाल जं.
VGLJ VIRANGANA LAKSHMIBAI JHANSI वीरांगना लक्ष्मीबाई झाँसी
KOTA KOTA JN. कोटा जं.
NZM HAZRAT NIZAMUDDIN हज़रत निज़ामुद्दीन`
  .split("\n")
  .map((line) => {
    const [code, ...a] = line.split(" ");
    const i = a.findIndex((w) => /[\u0900-\u097f]/.test(w));
    return {
      kind: "station",
      code,
      english: a.slice(0, i).join(" "),
      hindi: a.slice(i).join(" "),
    };
  });
const words: Record<string, string> = {
  LUCKNOW: "लखनऊ",
  GORAKHPUR: "गोरखपुर",
  JAIPUR: "जयपुर",
  JHANSI: "झाँसी",
  JHANSIYA: "झाँसिया",
  INDORE: "इंदौर",
  BAREILLY: "बरेली",
  ALIGARH: "अलीगढ़",
  TUNDLA: "टूंडला",
  ETAWAH: "इटावा",
  FATEHPUR: "फतेहपुर",
  GHAZIABAD: "गाजियाबाद",
  GANDHIDHAM: "गांधीधाम",
  AMRITSAR: "अमृतसर",
  CHANDIGARH: "चंडीगढ़",
  CHENNAI: "चेन्नई",
  KOLKATA: "कोलकाता",
  HOWRAH: "हावड़ा",
  PUNE: "पुणे",
  SURAT: "सूरत",
  AHMEDABAD: "अहमदाबाद",
  RANCHI: "रांची",
  GUWAHATI: "गुवाहाटी",
  BENGALURU: "बेंगलुरु",
  HYDERABAD: "हैदराबाद",
  SECUNDERABAD: "सिकंदराबाद",
  ANAND: "आनन्द",
  VIHAR: "विहार",
  JAMMU: "जम्मू",
  TAWI: "तवी",
  TEJAS: "तेजस",
  GARIB: "गरीब",
  RATH: "रथ",
  GARIBRATH: "गरीब रथ",
  SPECIALS: "विशेष",
  SUMMER: "ग्रीष्मकालीन",
  HOLI: "होली",
  DIWALI: "दीपावली",
  PUJA: "पूजा",
  BANDHAN: "बंधन",
  SHRAMSHAKTIEXPRESS: "श्रमशक्ति एक्सप्रेस",
  KANPUR: "कानपुर",
  CENTRAL: "सेन्ट्रल",
  NEW: "नई",
  DELHI: "दिल्ली",
  UDHANA: "उधना",
  MUMBAI: "मुंबई",
  BANDRA: "बांद्रा",
  PRAYAGRAJ: "प्रयागराज",
  PATNA: "पटना",
  VARANASI: "वाराणसी",
  KOTA: "कोटा",
  BHOPAL: "भोपाल",
  AGRA: "आगरा",
  JN: "जं",
  JUNCTION: "जंक्शन",
  CANTT: "छावनी",
  TERMINAL: "टर्मिनल",
  TERMINUS: "टर्मिनस",
  SHRAM: "श्रम",
  SHAKTI: "शक्ति",
  SHRAMSHAKTI: "श्रमशक्ति",
  INTERCITY: "इंटरसिटी",
  SUPERFAST: "सुपरफास्ट",
  SF: "सुपरफास्ट",
  EXP: "एक्स",
  EXPRESS: "एक्सप्रेस",
  WEEKLY: "साप्ताहिक",
  FESTIVAL: "पर्व",
  SPECIAL: "विशेष",
  SPL: "विशेष",
  TRAIN: "गाड़ी",
  PASSENGER: "पैसेंजर",
  MAIL: "मेल",
  VANDE: "वंदे",
  BHARAT: "भारत",
  SHATABDI: "शताब्दी",
  RAJDHANI: "राजधानी",
  DURONTO: "दुरंतो",
  HUMSAFAR: "हमसफर",
  UNRESERVED: "अनारक्षित",
  RESERVED: "आरक्षित",
  SLEEPER: "शयनयान",
  CLASS: "श्रेणी",
  GENERAL: "सामान्य",
  COACH: "कोच",
  FIRST: "प्रथम",
  SECOND: "द्वितीय",
  AC: "एसी",
  UP: "UP",
  DN: "DN",
  MEMU: "मेमू",
  DEMU: "डेमू",
  DAILY: "दैनिक",
  VIA: "वाया",
};
const consonants: Record<string, string> = {
  chh: "छ",
  sh: "श",
  kh: "ख",
  gh: "घ",
  ch: "च",
  jh: "झ",
  th: "थ",
  dh: "ध",
  bh: "भ",
  ph: "फ",
  k: "क",
  q: "क",
  g: "ग",
  c: "क",
  j: "ज",
  t: "त",
  d: "द",
  n: "न",
  p: "प",
  b: "ब",
  m: "म",
  y: "य",
  r: "र",
  l: "ल",
  v: "व",
  w: "व",
  s: "स",
  h: "ह",
  f: "फ",
  z: "ज़",
  x: "क्स",
};
const vowels: Record<string, string> = {
  aa: "आा",
  ee: "ईी",
  ii: "ईी",
  oo: "ऊू",
  uu: "ऊू",
  ai: "ऐै",
  au: "औौ",
  a: "अ",
  i: "इि",
  u: "उु",
  e: "एे",
  o: "ओो",
};
function roman(s: string) {
  s = s.toLowerCase();
  let out = "",
    last = false;
  while (s) {
    const k =
      [3, 2, 1]
        .map((n) => s.slice(0, n))
        .find((t) => vowels[t] || consonants[t]) || s[0];
    s = s.slice(k.length);
    if (vowels[k]) {
      out += last ? vowels[k].slice(1) : vowels[k][0];
      last = false;
    } else {
      if (last && /^[ryv]/.test(k)) out += "्";
      out += consonants[k] || k;
      last = true;
    }
  }
  return out;
}
export function suggest(english: string, kind: string, rows: Entry[]) {
  const key = norm(english);
  const lookup = (k: string) =>
    rows.find((e) => e.kind === kind && norm(e.english) === k) ||
    [...rows, ...stations].find(
      (e) => e.kind === "station" && norm(e.english) === k,
    );
  const exact = lookup(key);
  if (exact) return { value: exact.hindi, guess: false };
  let guess = false;
  const value = key
    .split(/(\s+-\s+)/)
    .map(
      (t) =>
        lookup(t)?.hindi ||
        t.replace(/[A-Z]+/g, (w) => {
          if (words[w]) return words[w];
          guess = true;
          return roman(w);
        }),
    )
    .join("");
  return { value, guess };
}
