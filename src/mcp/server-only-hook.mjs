/**
 * Resolve `server-only` to an empty module.
 * Next substitutes that package for React Server Components. This MCP process
 * is server-side too, but it is not a React bundle, so the package's default
 * export would throw. `--conditions=react-server` covers the same case; this
 * hook remains if the condition is dropped.
 */
export async function resolve(specifier, context, nextResolve) {
  if (specifier === "server-only") {
    return {
      shortCircuit: true,
      url: new URL("./server-only-empty.mjs", import.meta.url).href,
    };
  }
  return nextResolve(specifier, context);
}
