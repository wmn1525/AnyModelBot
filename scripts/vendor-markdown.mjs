#!/usr/bin/env node
// 对话和右侧预览里的公式（KaTeX）与图表（Mermaid）：从 npm 取固定版本的官方构建，核对 sha512 后复制进 ui/vendor/katex、ui/vendor/mermaid
//（随界面打包、不进多语言检查，用到时才加载，见 ui/lib/math.js、ui/lib/diagram.js）。不作为开发依赖：Mermaid 的 npm 包有 130 MB，只要其中的浏览器构建。
// 升级：改下面的版本和 integrity（npm view <包>@<版本> dist.integrity），运行 node scripts/vendor-markdown.mjs，提交 ui/vendor。
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VENDOR = path.join(ROOT, "ui/vendor");
const PACKAGES = {
  katex: { version: "0.19.1", integrity: "sha512-jG8uKntjSEcm2EpQOh0XturpPuuC9r3Sq5HLHdsFdWZT27E672SF19QEi+of0/YeOy15lDgRhKvr5614uRrEfA==" },
  mermaid: { version: "12.3.0", integrity: "sha512-4113TdXeLAsMruJ79OpFL5O8+LTFXhQqZ260rF3tgUmiNAtRm4Uume04I+65PRN6yZ69J4f8rVYWW8zRk65UYw==" },
};

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "amb-vendor-md-"));
/** 下载、核对、解包；返回包目录 */
function fetchPackage(name) {
  const { version, integrity } = PACKAGES[name];
  const dir = path.join(tmp, name);
  fs.mkdirSync(dir);
  execFileSync("npm", ["pack", `${name}@${version}`, "--silent", "--pack-destination", dir], { cwd: dir, stdio: ["ignore", "ignore", "inherit"], shell: process.platform === "win32" });
  const file = path.join(dir, fs.readdirSync(dir).find((f) => f.endsWith(".tgz")));
  const got = "sha512-" + createHash("sha512").update(fs.readFileSync(file)).digest("base64");
  if (got !== integrity) throw new Error(`${name}@${version}: integrity mismatch (${got})`);
  execFileSync("tar", ["xzf", file, "-C", dir]);
  return path.join(dir, "package");
}
const fresh = (name) => {
  const out = path.join(VENDOR, name);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  return out;
};
const copy = (from, to) => {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
};

function vendorKatex() {
  const pkg = fetchPackage("katex");
  const out = fresh("katex");
  copy(path.join(pkg, "dist/katex.mjs"), path.join(out, "katex.mjs"));
  copy(path.join(pkg, "dist/contrib/mhchem.mjs"), path.join(out, "contrib/mhchem.mjs")); // 化学式 \ce{}，它按相对路径引用 ../katex.mjs
  for (const f of fs.readdirSync(path.join(pkg, "dist/fonts"))) if (f.endsWith(".woff2")) copy(path.join(pkg, "dist/fonts", f), path.join(out, "fonts", f));
  // 只带 woff2；整份样式放进 components 层，页面样式（app 层）才能盖过它
  const css = fs.readFileSync(path.join(pkg, "dist/katex.min.css"), "utf8").replace(/,url\(fonts\/[^)]+\.(?:woff|ttf)\) format\("[^"]+"\)/g, "");
  if (/\.(?:woff|ttf)\)/.test(css)) throw new Error("katex.min.css: unexpected font sources");
  fs.writeFileSync(path.join(out, "katex.css"), `@layer components{${css.trim()}}\n`);
  copy(path.join(pkg, "LICENSE"), path.join(out, "LICENSE"));
  fs.writeFileSync(path.join(out, "VERSION"), `KaTeX ${PACKAGES.katex.version} (katex, MIT) + contrib/mhchem\n`);
}

function vendorMermaid() {
  const pkg = fetchPackage("mermaid");
  const out = fresh("mermaid");
  // 按图的种类拆开的 ES 模块：入口很小，画哪种图才加载哪一块
  copy(path.join(pkg, "dist/mermaid.esm.min.mjs"), path.join(out, "mermaid.esm.min.mjs"));
  const chunks = "chunks/mermaid.esm.min";
  for (const f of fs.readdirSync(path.join(pkg, "dist", chunks))) if (f.endsWith(".mjs")) copy(path.join(pkg, "dist", chunks, f), path.join(out, chunks, f));
  for (const f of fs.readdirSync(out, { recursive: true }))
    if (f.endsWith(".mjs")) fs.writeFileSync(path.join(out, f), fs.readFileSync(path.join(out, f), "utf8").replace(/\n?\/\/# sourceMappingURL=.*\s*$/, "\n"));
  copy(path.join(pkg, "LICENSE"), path.join(out, "LICENSE"));
  const { dependencies } = JSON.parse(fs.readFileSync(path.join(pkg, "package.json"), "utf8"));
  const bundled = Object.keys(dependencies).filter((d) => !d.startsWith("@types/")).sort();
  fs.writeFileSync(path.join(out, "VERSION"), `Mermaid ${PACKAGES.mermaid.version} (mermaid, MIT), browser ES module build\nbundles: ${bundled.join(" ")}\n`);
}

try {
  vendorKatex();
  vendorMermaid();
  for (const name of Object.keys(PACKAGES)) console.log(fs.readFileSync(path.join(VENDOR, name, "VERSION"), "utf8").split("\n")[0], "→", `ui/vendor/${name}`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
