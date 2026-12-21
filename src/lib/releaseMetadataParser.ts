export const RELEASE_LANGUAGE_OPTIONS = [
  "English",
  "Japanese",
  "French",
  "Spanish",
  "German",
  "Korean",
  "Hindi",
] as const;

export const RELEASE_AUDIO_FLAG_OPTIONS = [
  "DUAL",
  "MULTI",
  "SUB",
  "DUB",
] as const;

export const RELEASE_EDITION_OPTIONS = [
  "PROPER",
  "REPACK",
  "Extended",
  "Unrated",
  "Director's Cut",
  "Remastered",
  "IMAX",
  "Internal",
] as const;

export interface ExtractedEpisodeInfo {
  episodeNumbers: number[];
  episodeStart: number | null;
  episodeEnd: number | null;
  seasonFromEpisode: number | null;
}

export interface ExtractedReleaseMeta {
  languages: string[];
  audioFlags: string[];
  editions: string[];
}

const SEP_START = "(?:^|[\\s._\\-([/])";
const SEP_END = "(?:$|[\\s._\\-)\\]/])";

const LANGUAGE_RULES: Array<{ label: string; regex: RegExp }> = [
  {
    label: "English",
    regex: new RegExp(`${SEP_START}(?:english|eng)${SEP_END}`, "i"),
  },
  {
    label: "Japanese",
    regex: new RegExp(`${SEP_START}(?:japanese|jpn|jap)${SEP_END}`, "i"),
  },
  {
    label: "French",
    regex: new RegExp(
      `${SEP_START}(?:french|truefrench|vff|vfq|fre)${SEP_END}`,
      "i"
    ),
  },
  {
    label: "Spanish",
    regex: new RegExp(
      `${SEP_START}(?:spanish|castellano|latino|spa)${SEP_END}`,
      "i"
    ),
  },
  {
    label: "German",
    regex: new RegExp(`${SEP_START}(?:german|deutsch|ger|deu)${SEP_END}`, "i"),
  },
  {
    label: "Korean",
    regex: new RegExp(`${SEP_START}(?:korean|kor)${SEP_END}`, "i"),
  },
  {
    label: "Hindi",
    regex: new RegExp(`${SEP_START}(?:hindi|hin)${SEP_END}`, "i"),
  },
];

const AUDIO_FLAG_RULES: Array<{ label: string; regex: RegExp }> = [
  {
    label: "DUAL",
    regex: new RegExp(`${SEP_START}dual(?:[.\\s_-]?audio)?${SEP_END}`, "i"),
  },
  {
    label: "MULTI",
    regex: new RegExp(
      `${SEP_START}multi(?:[.\\s_-]?(?:audio|subs?))?${SEP_END}`,
      "i"
    ),
  },
  {
    label: "SUB",
    regex: new RegExp(
      `${SEP_START}(?:(?:eng(?:lish)?|multi|hard)[.\\s_-]?)?sub(?:bed|s)?|${SEP_START}vostfr${SEP_END}`,
      "i"
    ),
  },
  {
    label: "DUB",
    regex: new RegExp(
      `${SEP_START}(?:(?:eng(?:lish)?|multi)[.\\s_-]?)?dub(?:bed)?${SEP_END}`,
      "i"
    ),
  },
];

const EDITION_RULES: Array<{ label: string; regex: RegExp }> = [
  { label: "PROPER", regex: new RegExp(`${SEP_START}proper${SEP_END}`, "i") },
  {
    label: "REPACK",
    regex: new RegExp(`${SEP_START}(?:repack\\d?|rerip)${SEP_END}`, "i"),
  },
  {
    label: "Extended",
    regex: new RegExp(
      `${SEP_START}extended(?:[.\\s_-]?(?:cut|edition))?${SEP_END}`,
      "i"
    ),
  },
  { label: "Unrated", regex: new RegExp(`${SEP_START}unrated${SEP_END}`, "i") },
  {
    label: "Director's Cut",
    regex: new RegExp(`${SEP_START}director'?s?[.\\s_-]?cut${SEP_END}`, "i"),
  },
  {
    label: "Remastered",
    regex: new RegExp(`${SEP_START}remastered${SEP_END}`, "i"),
  },
  { label: "IMAX", regex: new RegExp(`${SEP_START}imax${SEP_END}`, "i") },
  {
    label: "Internal",
    regex: new RegExp(`${SEP_START}internal${SEP_END}`, "i"),
  },
];

const MAX_EXPANDED_RANGE = 50;

const S_E_RANGE_REGEX =
  /(?:^|[\s._\-([/])S(\d{1,2})E(\d{1,3})(?:(?:-E?(\d{1,3}))|((?:E\d{1,3})+))?(?:$|[\s._\-)\]/])/i;
const X_EP_RANGE_REGEX =
  /(?:^|[\s._\-([/])(\d{1,2})x(\d{1,3})(?:-(?:\d{1,2}x)?(\d{1,3}))?(?:$|[\s._\-)\]/])/i;
const STANDALONE_EP_REGEX =
  /(?:^|[\s._\-([/])(?:Ep(?:isode)?[\s._-]?(\d{1,3})(?:-(\d{1,3}))?)(?:$|[\s._\-)\]/])/i;

function expandEpisodeRange(start: number, end: number): number[] {
  if (!Number.isInteger(start) || start < 0) return [];
  const safeEnd =
    Number.isInteger(end) && end >= start
      ? Math.min(end, start + MAX_EXPANDED_RANGE - 1)
      : start;
  const nums: number[] = [];
  for (let ep = start; ep <= safeEnd; ep++) {
    nums.push(ep);
  }
  return nums;
}

export function extractEpisodeInfo(title: string): ExtractedEpisodeInfo {
  if (!title) {
    return {
      episodeNumbers: [],
      episodeStart: null,
      episodeEnd: null,
      seasonFromEpisode: null,
    };
  }

  const seMatch = title.match(S_E_RANGE_REGEX);
  if (seMatch?.[1] && seMatch[2]) {
    const season = Number(seMatch[1]);
    const start = Number(seMatch[2]);
    let episodeNumbers: number[];
    if (seMatch[3]) {
      episodeNumbers = expandEpisodeRange(start, Number(seMatch[3]));
    } else if (seMatch[4]) {
      const extras = Array.from(seMatch[4].matchAll(/E(\d{1,3})/gi)).map((m) =>
        Number(m[1])
      );
      episodeNumbers = Array.from(new Set([start, ...extras])).sort(
        (a, b) => a - b
      );
    } else {
      episodeNumbers = [start];
    }
    return {
      episodeNumbers,
      episodeStart: episodeNumbers[0] ?? null,
      episodeEnd: episodeNumbers[episodeNumbers.length - 1] ?? null,
      seasonFromEpisode: season,
    };
  }

  const xMatch = title.match(X_EP_RANGE_REGEX);
  if (xMatch?.[1] && xMatch[2]) {
    const season = Number(xMatch[1]);
    const start = Number(xMatch[2]);
    const end = xMatch[3] ? Number(xMatch[3]) : start;
    const episodeNumbers = expandEpisodeRange(start, end);
    return {
      episodeNumbers,
      episodeStart: episodeNumbers[0] ?? null,
      episodeEnd: episodeNumbers[episodeNumbers.length - 1] ?? null,
      seasonFromEpisode: season,
    };
  }

  const epMatch = title.match(STANDALONE_EP_REGEX);
  if (epMatch?.[1]) {
    const start = Number(epMatch[1]);
    const end = epMatch[2] ? Number(epMatch[2]) : start;
    const episodeNumbers = expandEpisodeRange(start, end);
    return {
      episodeNumbers,
      episodeStart: episodeNumbers[0] ?? null,
      episodeEnd: episodeNumbers[episodeNumbers.length - 1] ?? null,
      seasonFromEpisode: null,
    };
  }

  return {
    episodeNumbers: [],
    episodeStart: null,
    episodeEnd: null,
    seasonFromEpisode: null,
  };
}

export function extractLanguagesAndEditions(
  title: string
): ExtractedReleaseMeta {
  if (!title) {
    return { languages: [], audioFlags: [], editions: [] };
  }

  const languages: string[] = [];
  for (const rule of LANGUAGE_RULES) {
    if (rule.regex.test(title)) {
      languages.push(rule.label);
    }
  }

  const audioFlags: string[] = [];
  for (const rule of AUDIO_FLAG_RULES) {
    if (rule.regex.test(title)) {
      audioFlags.push(rule.label);
    }
  }

  const editions: string[] = [];
  for (const rule of EDITION_RULES) {
    if (rule.regex.test(title)) {
      editions.push(rule.label);
    }
  }

  return { languages, audioFlags, editions };
}
