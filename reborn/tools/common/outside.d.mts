export function stripExtended(p: string): string;
export function realPathLoose(p: string): string;
export function isInside(child: string, parent: string): boolean;
export function findRepoRoot(start?: string): string | null;
export function assertOutsideRepo(out: string, root?: string | null): string;
