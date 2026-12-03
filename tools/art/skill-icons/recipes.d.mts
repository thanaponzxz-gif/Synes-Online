// types of recipes.mjs (the icon recipes are plain data read by render.js in the browser and by tests)
export interface IconRecipe { id: string; title?: string; bg: string[]; smoke?: boolean; layers: Record<string, unknown>[] }
export const RECIPES: IconRecipe[];
