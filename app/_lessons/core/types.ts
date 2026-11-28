// A lesson is data: a list of scenes, played one after the other by the player (app/_lessons/player). Animated scenes play on their own;
// a checkpoint pauses the lesson on a question. A lesson is a JSON file (public/lesson-files/, or imported by the user), checked by
// core/parse.ts before it is played; see app/_lessons/README.md.

/** a point on the map: [longitude, latitude] in degrees */
export type LonLat = readonly [number, number];

/** what the map's camera looks at: a centre, and how many degrees of longitude fit across the screen */
export interface Camera {
  center: LonLat;
  span: number;
}

export interface MapData {
  /** seas, lakes and gulfs (the land is everything else); drawn over the regions, so the regions' coasts come out right on their own */
  water: readonly (readonly LonLat[])[];
  /** islands, drawn over the water */
  islands?: readonly (readonly LonLat[])[];
  rivers?: readonly (readonly LonLat[])[];
  /** areas that are revealed during the lesson (an empire at a date…); each grows outward from `from` */
  regions: Readonly<Record<string, { shape: readonly LonLat[]; from: LonLat; color: string; label?: { text: string; at: LonLat } }>>;
  places: Readonly<Record<string, { name: string; at: LonLat }>>;
}

interface SceneBase {
  id: string;
  /** the line under the picture (what the narrator says) */
  caption?: string;
  /** a narration file; the scene does not end before it does */
  audio?: string;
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
  camera: { from: Camera; to?: Camera; at?: number; duration?: number };
  /** regions already there when the scene opens */
  shown?: readonly string[];
  /** regions that grow during the scene */
  regions?: readonly { region: string; at?: number; duration?: number }[];
  /** places already there when the scene opens */
  known?: readonly string[];
  /** places that appear during the scene */
  places?: readonly { place: string; at?: number }[];
  cards?: readonly Card[];
}

export interface TimelineScene extends SceneBase {
  type: "timeline";
  title?: string;
  events: readonly { year: string; label: string }[];
  /** the event that is lit up at the end */
  highlight?: number;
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
}

export type Scene = TitleScene | MapScene | TimelineScene | CheckpointScene;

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
