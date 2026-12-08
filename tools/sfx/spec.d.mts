export interface SpecLayer { src?: string; start?: number; end?: number; rate?: number; hp?: number; lp?: number; gainDb?: number; at?: number; variants?: (string | Omit<SpecLayer, 'variants'>)[] }
export interface SpecSound { id: string; pack: string; src?: string; variants?: string[]; start?: number; end?: number; rate?: number; hp?: number; lp?: number; playDb?: number; eq?: [number, number, number?][]; layers?: SpecLayer[]; [k: string]: unknown }
export interface Spec { version: string; packs: Record<string, string>; sounds: SpecSound[]; music?: { id: string; pack: string; src: string; [k: string]: unknown }[]; base?: string; dropPacks?: string[]; cc0Only?: boolean; [k: string]: unknown }
export function deriveSpec(spec: Spec, base: Spec | null): Spec;
export function usedPacks(spec: Spec): string[];
export function notCc0(spec: Spec): string[];
export function loadSpec(file: string): Spec;
