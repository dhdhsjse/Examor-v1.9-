import { labStore } from "@/app/_labkit/files";

// Where the electricity lab keeps its own data (the bench being worked on, My benches): the folder "electricity" of the app's data in
// the desktop app, the IndexedDB database "examorElectricity" in a browser. How they are written: app/_labkit/files.ts.
export const { pathOf, readJson, writeJson, removeJson } = labStore("electricity", "examorElectricity");
