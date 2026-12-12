// Rebuild from pinned packages in a temporary directory. No build is needed to serve the site.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = mkdtempSync(join(tmpdir(), "dify-engines-"));
const dest = fileURLToPath(new URL(".", import.meta.url));
execFileSync(
  "npm",
  [
    "install",
    "--prefix",
    root,
    "--no-audit",
    "--no-fund",
    "esbuild@0.28.2",
    "gsap@3.15.1",
    "three@0.187.0",
    "impress.js@1.1.0",
  ],
  { stdio: "inherit" },
);
const modules = join(root, "node_modules");
const { build } = await import(join(modules, "esbuild/lib/main.js"));
const pack = (name, contents) =>
  build({
    stdin: { contents, resolveDir: root },
    bundle: true,
    format: "esm",
    minify: true,
    legalComments: "inline",
    outfile: join(dest, name + ".js"),
  });
await pack(
  "motion",
  `
export {gsap} from 'gsap';
export {ScrollTrigger} from 'gsap/ScrollTrigger';
export {SplitText} from 'gsap/SplitText';`,
);

// Only load the camera, utilities and GC. The host owns URL state, input and viewport.
const read = (f) => readFileSync(join(modules, "impress.js/src", f), "utf8");
let core = read("impress.js");
for (const [start, end] of [
  ["// First we set up the viewport", "// Initialize configuration object"],
  [
    "// Adding hash change support.",
    'body.classList.add( "impress-disabled" );',
  ],
]) {
  const from = core.indexOf(start),
    to = core.indexOf(end, from);
  if (from < 0 || to < 0) throw new Error("Review upstream impress.js changes");
  core = core.slice(0, from) + core.slice(to);
}
core = core.replace('".step"', '".dx-step"');
await pack(
  "camera",
  [
    core,
    read("lib/gc.js"),
    read("lib/util.js"),
    "export const impress = window.impress;",
    ...["Vector3", "Quaternion", "Matrix4"].map(
      (name) => "export {" + name + "} from 'three/src/math/" + name + ".js';",
    ),
    "export {CatmullRomCurve3} from 'three/src/extras/curves/CatmullRomCurve3.js';",
  ].join("\n"),
);
for (const lib of ["impress.js", "three"])
  copyFileSync(join(modules, lib, "LICENSE"), join(dest, lib + "-LICENSE"));
