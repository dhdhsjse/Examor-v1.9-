// The core works in SI: amounts in mol, volumes in m³, masses in g (molar masses in g/mol), times in s, conductivity in S/m.
// These conversions are the only place the units the student reads and types meet the core.

export type VolumeUnit = "mL" | "L";
export type AmountUnit = "mol" | "mmol";
export type ConcentrationUnit = "mol/L" | "mmol/L";
export type ConductivityUnit = "S/m" | "mS/m" | "mS/cm";

const VOLUME: Record<VolumeUnit, number> = { mL: 1e-6, L: 1e-3 };
const AMOUNT: Record<AmountUnit, number> = { mol: 1, mmol: 1e-3 };
const CONCENTRATION: Record<ConcentrationUnit, number> = {
  "mol/L": 1e3,
  "mmol/L": 1,
};
const CONDUCTIVITY: Record<ConductivityUnit, number> = {
  "S/m": 1,
  "mS/m": 1e-3,
  "mS/cm": 0.1,
};

/** a volume as read (mL, L) → m³, and back */
export const volumeToCore = (v: number, u: VolumeUnit) => v * VOLUME[u];
export const volumeFromCore = (m3: number, u: VolumeUnit) => m3 / VOLUME[u];

export const amountToCore = (v: number, u: AmountUnit) => v * AMOUNT[u];
export const amountFromCore = (mol: number, u: AmountUnit) => mol / AMOUNT[u];

/** mol/L → mol/m³, and back */
export const concentrationToCore = (v: number, u: ConcentrationUnit) => v * CONCENTRATION[u];
export const concentrationFromCore = (molPerM3: number, u: ConcentrationUnit) => molPerM3 / CONCENTRATION[u];

export const conductivityToCore = (v: number, u: ConductivityUnit) => v * CONDUCTIVITY[u];
export const conductivityFromCore = (sPerM: number, u: ConductivityUnit) => sPerM / CONDUCTIVITY[u];
