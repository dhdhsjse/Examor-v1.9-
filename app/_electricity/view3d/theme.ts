// Electricity Lab: colours shared by the 3D bench and the panels.
export const ACCENT = "#5b8def";

export const PLATE_COLOR: Record<string, string> = {
  battery: "#dbe6f6",
  lamp: "#f6ead2",
  switch: "#d9eee2",
  breadboard: "#f7f7f4",
  battery9: "#dbe6f6",
  motor: "#e6e3f6",
  ledModule: "#f6dede",
  twoway: "#d9eee2",
  fuse: "#efe9dc",
  breaker: "#efe9dc",
  tester: "#e8edf3",
  steelwool: "#e8edf3",
  supply: "#dbe6f6",
  multimeter: "#e8edf3",
  ammeter: "#e8edf3",
  voltmeter: "#e8edf3",
  resistorModule: "#efe9dc",
  rheostat: "#efe9dc",
  teslameter: "#e8edf3",
  laplace: "#efe9dc",
  speaker: "#e6e3f6",
  acSupply: "#e8e2f3",
  alternator: "#e8e2f3",
  oscilloscope: "#e8edf3",
  calorimeter: "#efe9dc",
  hoist: "#e6e3f6",
  capacitor: "#dbe6f6",
  inductor: "#efe9dc",
  gbf: "#e8edf3",
  negR: "#e6e3f6",
};

export const setCursor = (c: string) => {
  document.body.style.cursor = c;
};
