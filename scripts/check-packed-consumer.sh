#!/usr/bin/env bash
# Run in a new directory outside the SDK so its dev dependencies cannot leak in.
set -euo pipefail
archive=${1:?expected an absolute SDK archive path}
tsc=${2:?expected an absolute path to the TypeScript compiler}
test ! -e package.json && test ! -e node_modules || exit 1
printf '%s\n' '{"private":true,"type":"module"}' > package.json
npm install --ignore-scripts --omit=dev --no-fund "$archive"
npm ls --omit=dev --all
cat > smoke.mts <<'EOF'
import { createInfomaniakClient, listDomains } from "liquid-potassium";
import { createInfomaniakOpenClawTools } from "liquid-potassium/openclaw/tools";

if (typeof createInfomaniakClient !== "function" || !listDomains().length ||
    typeof createInfomaniakOpenClawTools !== "function") {
  throw new Error("Missing SDK or tool exports");
}
try {
  import.meta.resolve("openclaw");
  throw new Error("The standalone SDK unexpectedly installed OpenClaw");
} catch (error) {
  if (!(error instanceof Error && "code" in error && error.code === "ERR_MODULE_NOT_FOUND")) throw error;
}
EOF
node "$tsc" --strict --noEmit --module nodenext --target es2022 smoke.mts
node --experimental-strip-types smoke.mts
