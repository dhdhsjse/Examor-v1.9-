// Times the app's heaviest local data files (the closest thing it has to endpoints): N fetches each from the static server.
// Usage: node dataload.mjs [n]
const N = Number(process.argv[2] || 10);
const files = [
  "/lesson-files/index.json",
  "/lesson-files/cold-war.json",
  "/lesson-files/1-november.json",
  "/rdkit/RDKit_minimal.js",
  "/rdkit/RDKit_minimal.wasm",
];
for (const f of files) {
  const ms = []; let bytes = 0;
  for (let i = 0; i < N; i++) {
    const t = performance.now();
    const r = await fetch("http://127.0.0.1:4321" + f, { cache: "no-store" });
    const b = await r.arrayBuffer();
    ms.push(performance.now() - t); bytes = b.byteLength;
  }
  const avg = ms.reduce((a, b) => a + b, 0) / ms.length;
  console.log(`${f}\t${(bytes / 1024).toFixed(0)} KB\tavg ${avg.toFixed(1)} ms\tmax ${Math.max(...ms).toFixed(1)} ms`);
}
