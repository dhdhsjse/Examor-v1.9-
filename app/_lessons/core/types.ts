// A lesson is data: a list of scenes, played one after the other by the player (app/_lessons/player). Animated scenes play on their own;
// a checkpoint pauses the lesson on a question. A lesson is a JSON file (public/lesson-files/, or imported by the user), checked by
// core/parse.ts before it is played; see app/_lessons/README.md.
import { RELIEFS, type ReliefName, type ReliefSpec } from "./reliefs";

/** a point on the map: [longitude, latitude] in degrees */
export type LonLat = readonly [number, number];

/** what the map's camera looks at: a centre, and how many degrees of longitude fit across the screen; tilted back (an oblique view,
 * degrees, 0 = straight down) and turned (degrees, clockwise) */
export interface Camera {
  center: LonLat;
  span: number;
  tilt?: number;
  rotate?: number;
}

/** a camera move: where it goes, when, how long, and how it eases ("smooth", the default; "whip": fast in the middle, soft at both
 * ends; "gentle"; "arrive": fast at once, slowing to a soft stop, for a move that carries on from the scene before) */
export interface CameraMove {
  to: Camera;
  at: number;
  duration?: number;
  ease?: "smooth" | "whip" | "gentle" | "arrive";
}

/** one outline, or several (a country and its islands, a group of countries) */
export type Shape = readonly LonLat[] | readonly (readonly LonLat[])[];

export interface MapRegion {
  shape: Shape;
  /** where it grows from when it is revealed */
  from: LonLat;
  color: string;
  label?: { text: string; at: LonLat };
  /** drawn in stripes of its colour (land held or occupied, not owned) */
  hatch?: boolean;
}

export interface MapData {
  /** how the map is drawn: "parchment" (the default: pale land on a dark sea) or "atlas" (dark blue sea, muted green land, borders) */
  look?: "parchment" | "atlas";
  /** the world under the map, shared by every lesson: its name (`"earth"`: public/lesson-files/maps/earth/, made by
   * scripts/gen-lesson-earth.py). The lessons' loader reads that map's index into `tiles`, so a lesson file names it and never
   * copies it (a new picture of the world reaches every lesson at once) */
  world?: string;
  /** the world's tiles (from `world`, or written in full by an older lesson): a coarse picture of the whole world under everything,
   * then levels of square tiles (`deg` degrees, `ppd` pixels a degree, named "<west>_<north>" in `dir`/<z>/) loaded only where
   * the camera looks and only as close as it needs. With it, the regions tint the terrain instead of covering it, and `land` and
   * `borders` are not drawn (they are in the picture). */
  tiles?: {
    dir: string;
    world: { src: string; ppd: number };
    levels: readonly { z: number; ppd: number; deg: number; tiles: readonly string[] }[];
    /** the sources' credit line, shown in a corner of the map (the imagery's licence asks for it) */
    credit?: string;
  };
  /** names printed on the map itself (oceans, continents): they grow and shrink with it; `size` in degrees of latitude */
  labels?: readonly { text: string; at: LonLat; size?: number; rotate?: number; kind?: "sea" | "land" }[];
  /** a picture of soft haze that drifts over the map (scripts/gen-lesson-haze.py) */
  haze?: string;
  /** seas, lakes and gulfs (the land is everything else); drawn over the regions, so the regions' coasts come out right on their own */
  water: readonly (readonly LonLat[])[];
  /** the land, drawn on the sea (a world map: then everything not land is sea, and `water` is only lakes) */
  land?: readonly (readonly LonLat[])[];
  /** the borders between countries, as lines (with `land`) */
  borders?: readonly (readonly LonLat[])[];
  /** islands, drawn over the water */
  islands?: readonly (readonly LonLat[])[];
  rivers?: readonly (readonly LonLat[])[];
  /** areas that are revealed during the lesson (an empire at a date…); each grows outward from `from` */
  regions: Readonly<Record<string, MapRegion>>;
  places: Readonly<Record<string, { name: string; at: LonLat }>>;
}

/** a line drawn on the map from its first point to its last (a front, a border, a route); with `arrow`, an arrowhead leads it */
export interface MapLine {
  points: readonly LonLat[];
  at?: number;
  duration?: number;
  color?: string;
  arrow?: boolean;
  /** a two-point line bent into an arc: how far its middle moves sideways, as a share of its length (+ left, − right) */
  bend?: number;
  /** shown along the line once it is drawn */
  label?: { text: string; at: LonLat };
}

interface SceneBase {
  id: string;
  /** the line under the picture (what the narrator says) */
  caption?: string;
  /** a narration file; the scene does not end before it does */
  audio?: string;
  /** sound effects at moments of the scene (files relative to the lesson's folder, like `audio`); heard only when that moment plays */
  sounds?: readonly { src: string; at: number; volume?: number }[];
  /** seconds to stay on the last picture before going on (default 1.5) */
  hold?: number;
}

export interface TitleScene extends SceneBase {
  type: "title";
  kicker?: string;
  title: string;
}

/** a card beside the map: a date and place in small capitals, a title, a line of text */
export interface Card {
  at: number;
  kicker?: string;
  title: string;
  text?: string;
  side?: "start" | "end";
  /** when it leaves (else it stays to the end of the scene) */
  until?: number;
}

export interface MapScene extends SceneBase {
  type: "map";
  /** where the camera starts, its first move (`to`), and any moves after it (`then`) */
  camera: { from: Camera; to?: Camera; at?: number; duration?: number; ease?: CameraMove["ease"]; then?: readonly CameraMove[] };
  /** how the scene leaves: "dive" (the camera plunges on into the map, which blurs into the dark: into a non-map scene), or "clouds"
   * (it plunges into clouds, into a diorama scene that opens in them); a map scene that hands over to another map scene leaves
   * nothing: the next one starts where this camera ends */
  outro?: { kind: "dive" | "clouds"; at?: number };
  /** how it comes in: "rise" (the default: out of the dark) or "none" (it carries on from the map scene before, from where its
   * camera ended) */
  intro?: "rise" | "none";
  /** regions already there when the scene opens */
  shown?: readonly string[];
  /** regions that grow during the scene */
  regions?: readonly { region: string; at?: number; duration?: number }[];
  /** places already there when the scene opens */
  known?: readonly string[];
  /** places that appear during the scene */
  places?: readonly { place: string; at?: number }[];
  cards?: readonly Card[];
  /** a year written big over the darkened map, which then shrinks away (a new period) */
  year?: { text: string; at?: number; until?: number };
  /** everything but these regions fades back, from `at` */
  focus?: { keep: readonly string[]; at?: number };
  lines?: readonly MapLine[];
  /** rings spreading from a place (something happens there); `big`: a flash (a bomb, a revolution) */
  pulses?: readonly { place: string; at?: number; color?: string; count?: number; big?: boolean }[];
  /** numbered points: a number and a title on a pointer above (or below) a place */
  points?: readonly { place: string; title: string; n?: string; at?: number; below?: boolean }[];
}

/** one column of a comparison: a heading, then a person, a number counting up, and points, as they are there */
export interface CompareSide {
  title: string;
  kicker?: string;
  color?: string;
  /** a portrait medallion and a nameplate (`image`: a picture, else a silhouette) */
  person?: { name: string; role?: string; image?: string };
  /** a number counting from `from` to `to` */
  count?: { from: number; to: number; label?: string };
  items?: readonly string[];
  /** when the column appears (default: at once) */
  at?: number;
}

/** two columns side by side: two systems, two leaders, what is said and what is meant */
export interface CompareScene extends SceneBase {
  type: "compare";
  title?: string;
  sides: readonly [CompareSide, CompareSide];
  /** the points in turn, one each column ("pairs", the default), or a column's all before the next's ("sides") */
  order?: "pairs" | "sides";
  /** seconds between two points (default 1.4) */
  step?: number;
}

export interface TimelineScene extends SceneBase {
  type: "timeline";
  title?: string;
  events: readonly { year: string; label: string }[];
  /** the event that is lit up at the end */
  highlight?: number;
}

/** where a diorama's camera looks: a point of the model (`look`, metres east and south of its centre), how far away it is (metres),
 * leaning back from straight down (`tilt`, degrees, 0 = straight down) and facing (`turn`, degrees clockwise from north); `fov`, the
 * lens (degrees, default 40: wider feels faster) */
export interface DioramaCamera {
  look: readonly [number, number];
  dist: number;
  tilt?: number;
  turn?: number;
  fov?: number;
}

/** the cities and villages a diorama scene can show (built in code, player/diorama/cities/), and the named points of each (for
 * labels and pulses) */
const CITIES = {
  "baghdad-762": ["palace", "dome", "mosque", "court", "khurasan-gate", "basra-gate", "kufa-gate", "sham-gate", "tigris", "karkh", "bridge", "walls"],
  "aures-1954": ["dechra", "square", "guelaa", "gorge", "orchards", "trail"],
} as const;
/** a diorama's model: a city, or a relief ("<name>-relief": a region on its real land, made from data: core/reliefs.ts) */
export type DioramaModel = keyof typeof CITIES | `${ReliefName}-relief`;
const reliefs = Object.entries(RELIEFS) as [ReliefName, ReliefSpec][];
/** every model's named points (for labels and pulses) */
export const DIORAMAS: Record<DioramaModel, readonly string[]> = {
  ...CITIES,
  ...(Object.fromEntries(reliefs.map(([k, r]) => [`${k}-relief`, Object.keys(r.places)])) as Record<`${ReliefName}-relief`, string[]>),
};
/** the named lines of a model (borders, routes) a scene can draw on it (`lines`) */
export const DIORAMA_PATHS: Partial<Record<DioramaModel, readonly string[]>> = Object.fromEntries(
  reliefs.map(([k, r]) => [`${k}-relief`, Object.keys(r.paths)]),
);

/** a 3D model (a city), and a camera flying over it */
export interface DioramaScene extends SceneBase {
  type: "diorama";
  model: DioramaModel;
  camera: {
    from: DioramaCamera;
    to?: DioramaCamera;
    at?: number;
    duration?: number;
    ease?: CameraMove["ease"];
    then?: readonly { to: DioramaCamera; at: number; duration?: number; ease?: CameraMove["ease"] }[];
  };
  /** how it comes in: "rise" (the default: out of the dark) or "clouds" (out of the clouds a map scene dived into) */
  intro?: "rise" | "clouds";
  /** how it leaves: "dive" (into the dark) or "clouds" (into the clouds, into a diorama scene that opens in them) */
  outro?: { kind: "dive" | "clouds"; at?: number };
  /** name plates on points of the model, on a thin stem */
  labels?: readonly { anchor: string; text: string; kicker?: string; at?: number; until?: number }[];
  /** glowing lines drawn along named lines of the model (DIORAMA_PATHS), from their start, over `duration` (default 2 s) */
  lines?: readonly { path: string; at?: number; duration?: number; color?: string }[];
  /** rings spreading on the ground from a named point (something happens there) */
  pulses?: readonly { anchor: string; at?: number; count?: number; color?: string }[];
  cards?: readonly Card[];
  /** shows the frame rate and the quality the player chose (for testing on a computer) */
  stats?: boolean;
}

export interface CheckpointScene {
  id: string;
  type: "checkpoint";
  question: string;
  options: readonly string[];
  answer: number;
  /** said once it is answered right */
  explain?: string;
  /** the scene that "Watch again" goes back to (default: the scene just before) */
  replay?: string;
}

export interface LessonSettings {
  /** may jump ahead to scenes, and parts of scenes, not watched yet (default true) */
  skipAhead?: boolean;
  /** the checkpoints must be answered right to go on: no Skip, and nothing after an unanswered one opens (default false) */
  requireAnswers?: boolean;
  /** the scenes' sound effects (default true) */
  sounds?: boolean;
}

export type Scene = TitleScene | MapScene | DioramaScene | TimelineScene | CompareScene | CheckpointScene;

/** the courses of the lessons page, in their order there */
export const SUBJECTS = ["math", "history", "geography"] as const;
export type Subject = (typeof SUBJECTS)[number];

export interface Lesson {
  id: string;
  /** its course on the lessons page; a lesson with none is listed under "Other" */
  subject?: Subject;
  title: string;
  subtitle?: string;
  /** the language the lesson is written in (the player's buttons follow the app's language instead) */
  lang: "en" | "fr" | "ar";
  /** the colour of the lesson's card in the list (#rgb or #rrggbb) */
  color: string;
  /** how free the student is; by default a lesson is free, like a video: jump anywhere, skip any question */
  settings?: LessonSettings;
  map?: MapData;
  scenes: readonly Scene[];
}
