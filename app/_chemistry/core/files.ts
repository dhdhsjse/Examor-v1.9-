import { labStore } from "@/app/_labkit/files";

// Where the chemistry lab keeps its own data (the bench being worked on, My labs, versions): the folder "chemistry" of the app's data
// in the desktop app, the IndexedDB database "examorChemistry" in a browser. How they are written: app/_labkit/files.ts.
export const { pathOf, readJson, writeJson, removeJson } = labStore("chemistry", "examorChemistry");
