import {
  GRAPH_ALL_LIMIT,
  GRAPH_NETWORK_LIMIT,
  type GraphKind,
  type GraphMode,
} from "../../shared/api/graph";

const KEY = "mmc.graphSettings";

export type GraphSettings = {
  mode: GraphMode;
  kinds: GraphKind[];
  focusKind: GraphKind | null;
  limit: number;
};

export const ALL_KINDS: GraphKind[] = [
  "note",
  "chat",
  "idea",
  "doc",
  "link",
  "voice",
  "photo",
  "vault",
];

const DEFAULTS: GraphSettings = {
  mode: "overview",
  kinds: [...ALL_KINDS],
  focusKind: null,
  limit: GRAPH_NETWORK_LIMIT,
};

function isKind(value: unknown): value is GraphKind {
  return typeof value === "string" && (ALL_KINDS as string[]).includes(value);
}

function isMode(value: unknown): value is GraphMode {
  return value === "overview" || value === "network";
}

export function loadGraphSettings(): GraphSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS, kinds: [...ALL_KINDS] };
    const parsed = JSON.parse(raw) as Partial<GraphSettings> & { mode?: string };
    const mode = isMode(parsed.mode) ? parsed.mode : "overview";
    const kinds = Array.isArray(parsed.kinds)
      ? parsed.kinds.filter(isKind)
      : [...ALL_KINDS];
    return {
      mode,
      kinds: kinds.length > 0 ? kinds : [...ALL_KINDS],
      focusKind: isKind(parsed.focusKind) ? parsed.focusKind : null,
      limit:
        typeof parsed.limit === "number" &&
        parsed.limit >= 40 &&
        parsed.limit <= GRAPH_ALL_LIMIT
          ? Math.round(parsed.limit)
          : DEFAULTS.limit,
    };
  } catch {
    return { ...DEFAULTS, kinds: [...ALL_KINDS] };
  }
}

export function saveGraphSettings(settings: GraphSettings) {
  localStorage.setItem(KEY, JSON.stringify(settings));
}
