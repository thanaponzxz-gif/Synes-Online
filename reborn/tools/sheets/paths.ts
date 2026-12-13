// Re-export of the shared out-of-repo rule (tools/common/outside.mjs). Kept so existing imports keep working.
export { assertOutsideRepo, findRepoRoot as repoRoot, isInside, realPathLoose } from '../common/outside.mjs';
