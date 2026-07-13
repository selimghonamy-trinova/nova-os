import { handler } from "./index.js";

export function parseType(argv: string[]): "sync" | "nightly" {
  const t = argv[2];
  if (t === "sync" || t === "nightly") return t;
  throw new Error(`Usage: cli <sync|nightly> (got: ${t ?? "<none>"})`);
}

// Only run when invoked directly, not when imported by the test.
if (process.argv[1] && process.argv[1].endsWith("cli.js")) {
  const type = parseType(process.argv);
  handler({ type })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
