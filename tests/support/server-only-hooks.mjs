// Node module hook used only by the offline tests and the evaluation script:
// lets plain Node load files that start with `import "server-only"` (in the
// Next.js app that marker blocks the file from browser bundles).
export async function resolve(specifier, context, next) {
  if (specifier === "server-only") return { url: new URL("./empty.mjs", import.meta.url).href, shortCircuit: true };
  return next(specifier, context);
}
