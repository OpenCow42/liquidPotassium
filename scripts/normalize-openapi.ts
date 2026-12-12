import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

import { normalizeOpenApiSpec, type JsonObject } from "../src/openapi/normalize.js";

const inputPath = resolve("spec/infomaniak.raw.json");
const specOutputPath = resolve("spec/infomaniak.normalized.json");
const reportOutputPath = resolve("spec/normalization-report.json");

const raw = JSON.parse(await readFile(inputPath, "utf8")) as JsonObject;
const { spec, report } = normalizeOpenApiSpec(raw);

const outputDirectory = dirname(specOutputPath);
await mkdir(outputDirectory, { recursive: true });
const stagingDirectory = await mkdtemp(join(outputDirectory, ".normalize-"));
try {
  const stagedSpec = join(stagingDirectory, "normalized.json");
  const stagedReport = join(stagingDirectory, "report.json");
  await writeFile(stagedSpec, `${JSON.stringify(spec, null, 2)}\n`);
  await writeFile(stagedReport, `${JSON.stringify(report, null, 2)}\n`);
  await rename(stagedSpec, specOutputPath);
  await rename(stagedReport, reportOutputPath);
} finally {
  await rm(stagingDirectory, { recursive: true, force: true });
}

console.log(
  `Normalized ${report.operationCount} operations across ${Object.keys(report.domainCounts).length} domains with ${report.repairs.length} repairs.`,
);

