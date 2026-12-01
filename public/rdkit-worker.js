// RDKit.js (the chemistry engine, WASM) in a background thread, for the molecule tools of the exam editor: starting it and reading
// molecules no longer freeze the page. The page's side is app/_molecule/engine/rdkitWorker.ts; the steps are those of
// app/_molecule/engine/rdkitEngine.ts (which still runs them in the page when workers are not available or this one fails).
// A plain script (not bundled): it loads RDKit the same way the page does, from the app's own files in /rdkit.
/* global importScripts, initRDKitModule */
importScripts("/rdkit/RDKit_minimal.js");

let rd = null;
const ready = initRDKitModule({ locateFile: (file) => "/rdkit/" + file }).then((m) => {
  rd = m;
});
ready.catch(() => {}); // reported with the first request

// Parse, run `fn`, and always free the WASM memory.
function withMol(input, what, fn) {
  const m = rd.get_mol(input);
  if (!m || !m.is_valid()) {
    if (m) m.delete();
    throw new Error("Invalid " + what);
  }
  try {
    return fn(m);
  } finally {
    m.delete();
  }
}

const ops = {
  init: () => true,
  // the molfile with explicit hydrogens, and the depiction without them (null when RDKit cannot give it)
  depict: ({ input, what }) =>
    withMol(input, what, (m) => {
      const withH = m.add_hs();
      let heavy = null;
      try {
        heavy = m.get_molblock();
      } catch {
        heavy = null;
      }
      return { withH, heavy };
    }),
  smiles: ({ molfile }) =>
    withMol(molfile, "structure", (m) => {
      const bare = rd.get_mol(m.remove_hs());
      if (!bare) throw new Error("Invalid structure");
      try {
        // H2 has nothing but hydrogens: keep them.
        return bare.get_num_atoms() === 0 ? m.get_smiles() : bare.get_smiles();
      } finally {
        bare.delete();
      }
    }),
};

self.onmessage = async (e) => {
  const { id, op, args } = e.data;
  try {
    await ready;
  } catch (err) {
    // RDKit could not start here: the page runs it itself
    self.postMessage({ id, failed: true, error: String(err && err.message ? err.message : err) });
    return;
  }
  try {
    self.postMessage({ id, value: ops[op](args) });
  } catch (err) {
    self.postMessage({ id, error: err && err.message ? err.message : String(err) });
  }
};
