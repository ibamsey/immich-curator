import { register } from "node:module";

register(new URL("./server-only-hook.mjs", import.meta.url), import.meta.url);

/** Library logs must not share the process stream used for unexpected stdout. */
console.log = (...args) => {
  console.error(...args);
};
