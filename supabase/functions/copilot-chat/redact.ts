// Takes out what could identify a family before a message leaves for the AI
// provider. Best effort: it knows the names saved in the app, email addresses
// and phone numbers, but not, say, a grandparent's name typed into a question.

export type FamilyNames = { children: string[]; parent?: string | null; partner?: string | null };

// Names that are also everyday words are only replaced when capitalised, or
// "will she nap" would become "my child she nap".
const EVERYDAY = new Set([
  "will", "may", "joy", "rose", "hope", "grace", "faith", "mark", "art", "sunny", "angel", "happy",
  "honey", "star", "sky", "dawn", "summer", "april", "june", "august", "dear", "love", "an",
  "a", "i", "so", "my", "can", "in", "is", "do", "he", "she", "sweety", "lucky", "pinky",
]);

// Saved in place of a name. These identify nobody, and swapping them would
// spoil questions such as "she says mama".
const NOT_A_NAME = new Set([
  "baby", "babu", "beta", "beti", "mama", "mamma", "mom", "mommy", "mum", "mummy", "maa", "ma", "amma",
  "mother", "papa", "dad", "daddy", "dada", "appa", "baba", "father", "parent", "husband", "wife", "me",
]);

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function redact(text: string, names: FamilyNames): string {
  let out = text
    .replace(/[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>().,!?]+/g, "[email removed]")
    // Ten or more digits, allowing the spaces and dashes people write.
    .replace(/\+?\d(?:[\s().-]{0,2}\d){9,}/g, "[number removed]");

  const swaps: [string, string][] = [
    ...names.children.map((n): [string, string] => [n, "my child"]),
    [names.partner ?? "", "my partner"],
    [names.parent ?? "", "me"],
  ];
  // Full names first, then the first name on its own.
  const all = swaps
    .flatMap(([name, to]): [string, string][] => {
      const full = name.trim();
      const first = full.split(/\s+/)[0];
      return full === first ? [[full, to]] : [[full, to], [first, to]];
    })
    .filter(([name]) => name.length > 1 && !NOT_A_NAME.has(name.toLowerCase()))
    .sort((a, b) => b[0].length - a[0].length);

  for (const [name, to] of all) {
    const everyday = EVERYDAY.has(name.toLowerCase());
    const form = everyday ? name[0].toUpperCase() + name.slice(1) : name;
    // Not \b, which only understands Latin letters.
    out = out.replace(
      new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${escape(form)}(?![\\p{L}\\p{M}\\p{N}])`, everyday ? "gu" : "giu"),
      to
    );
  }
  return out;
}
