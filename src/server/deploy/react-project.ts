/**
 * Turns a generated single page website into a real React project (Vite + React 18):
 * every top level part of the page (header, hero, sections, footer) becomes its own component file,
 * the page's own CSS and fonts stay in index.html, and its scripts run after React has rendered.
 * Vercel builds the project with `npm run build` and hosts the dist folder.
 */

type Node =
  | { type: "text"; text: string }
  | { type: "el"; tag: string; attrs: Array<[string, string | null]>; children: Node[]; raw?: string };

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const RAW = new Set(["script", "style", "textarea", "title"]);

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", copy: "©", reg: "®", trade: "™", hellip: "…", mdash: "—", ndash: "–", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", middot: "·", times: "×", rarr: "→", larr: "←", bull: "•", deg: "°", euro: "€", pound: "£", star: "☆" };

function decode(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** A small forgiving HTML parser, enough for the well formed pages the Development team writes. */
export function parseHtml(html: string): Node[] {
  const root: Node = { type: "el", tag: "#root", attrs: [], children: [] };
  const stack: Array<Extract<Node, { type: "el" }>> = [root as Extract<Node, { type: "el" }>];
  let i = 0;
  const top = () => stack[stack.length - 1];
  while (i < html.length) {
    if (html.startsWith("<!--", i)) {
      const end = html.indexOf("-->", i + 4);
      i = end === -1 ? html.length : end + 3;
      continue;
    }
    if (html[i] === "<" && html[i + 1] === "!") {
      const end = html.indexOf(">", i);
      i = end === -1 ? html.length : end + 1;
      continue;
    }
    if (html[i] === "<" && html[i + 1] === "/") {
      const end = html.indexOf(">", i);
      const name = html.slice(i + 2, end === -1 ? html.length : end).trim().toLowerCase();
      i = end === -1 ? html.length : end + 1;
      const at = stack.map((n) => n.tag).lastIndexOf(name);
      if (at > 0) stack.length = at;
      continue;
    }
    if (html[i] === "<" && /[a-zA-Z]/.test(html[i + 1] ?? "")) {
      let j = i + 1;
      while (j < html.length && /[^\s/>]/.test(html[j])) j++;
      const tag = html.slice(i + 1, j).toLowerCase();
      const attrs: Array<[string, string | null]> = [];
      let selfClose = false;
      while (j < html.length) {
        while (/\s/.test(html[j] ?? "")) j++;
        if (html[j] === ">") { j++; break; }
        if (html[j] === "/" && html[j + 1] === ">") { selfClose = true; j += 2; break; }
        if (html[j] === "/") { j++; continue; }
        let k = j;
        while (k < html.length && /[^\s=/>]/.test(html[k])) k++;
        const name = html.slice(j, k);
        j = k;
        while (/\s/.test(html[j] ?? "")) j++;
        let value: string | null = null;
        if (html[j] === "=") {
          j++;
          while (/\s/.test(html[j] ?? "")) j++;
          const q = html[j];
          if (q === '"' || q === "'") {
            const end = html.indexOf(q, j + 1);
            value = html.slice(j + 1, end === -1 ? html.length : end);
            j = end === -1 ? html.length : end + 1;
          } else {
            let e = j;
            while (e < html.length && /[^\s>]/.test(html[e])) e++;
            value = html.slice(j, e);
            j = e;
          }
        }
        if (name) attrs.push([name, value === null ? null : decode(value)]);
      }
      i = j;
      const el: Extract<Node, { type: "el" }> = { type: "el", tag, attrs, children: [] };
      top().children.push(el);
      if (RAW.has(tag) && !selfClose) {
        const close = html.toLowerCase().indexOf(`</${tag}`, i);
        el.raw = html.slice(i, close === -1 ? html.length : close);
        const gt = close === -1 ? -1 : html.indexOf(">", close);
        i = gt === -1 ? html.length : gt + 1;
        continue;
      }
      if (!VOID.has(tag) && !selfClose) stack.push(el);
      continue;
    }
    const next = html.indexOf("<", i + 1);
    const text = html.slice(i, next === -1 ? html.length : next);
    top().children.push({ type: "text", text: decode(text) });
    i = next === -1 ? html.length : next;
  }
  return root.type === "el" ? root.children : [];
}

const ATTR: Record<string, string> = {
  class: "className", for: "htmlFor", tabindex: "tabIndex", readonly: "readOnly", maxlength: "maxLength", minlength: "minLength",
  colspan: "colSpan", rowspan: "rowSpan", crossorigin: "crossOrigin", srcset: "srcSet", autoplay: "autoPlay", playsinline: "playsInline",
  frameborder: "frameBorder", allowfullscreen: "allowFullScreen", enctype: "encType", autocomplete: "autoComplete", autofocus: "autoFocus",
  contenteditable: "contentEditable", novalidate: "noValidate", datetime: "dateTime", "http-equiv": "httpEquiv", "accept-charset": "acceptCharset",
  charset: "charSet", spellcheck: "spellCheck", referrerpolicy: "referrerPolicy", fetchpriority: "fetchPriority", usemap: "useMap",
  "xlink:href": "xlinkHref", "xml:space": "xmlSpace", "xmlns:xlink": "xmlnsXlink", "xml:lang": "xmlLang", inputmode: "inputMode",
  enterkeyhint: "enterKeyHint", formaction: "formAction", cellpadding: "cellPadding", cellspacing: "cellSpacing", ismap: "isMap",
  marginheight: "marginHeight", marginwidth: "marginWidth", allowtransparency: "allowTransparency", viewbox: "viewBox",
  preserveaspectratio: "preserveAspectRatio", hreflang: "hrefLang", accesskey: "accessKey", controlslist: "controlsList",
};

const camel = (s: string) => s.replace(/[-:]([a-z])/g, (_, c: string) => c.toUpperCase());

function styleObject(css: string): string {
  const parts: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of css) {
    if (ch === "(") depth++;
    if (ch === ")") depth = Math.max(0, depth - 1);
    if (ch === ";" && depth === 0) { parts.push(cur); cur = ""; } else cur += ch;
  }
  parts.push(cur);
  const obj: Record<string, string> = {};
  for (const p of parts) {
    const at = p.indexOf(":");
    if (at === -1) continue;
    const prop = p.slice(0, at).trim();
    const value = p.slice(at + 1).trim();
    if (!prop || !value) continue;
    const key = prop.startsWith("--") ? prop : camel(prop.toLowerCase()).replace(/^Ms/, "ms");
    obj[key] = value;
  }
  return JSON.stringify(obj);
}

function attrsJsx(tag: string, attrs: Array<[string, string | null]>): string {
  const out: string[] = [];
  for (const [rawName, value] of attrs) {
    const lower = rawName.toLowerCase();
    if (lower.startsWith("on")) {
      // Inline handlers become data attributes; the site script wires them up after React renders.
      if (value) out.push(`${JSON.stringify(`data-nz-${lower}`).slice(1, -1)}=${JSON.stringify(value)}`);
      continue;
    }
    if (lower === "style") {
      if (value) out.push(`style={${styleObject(value)}}`);
      continue;
    }
    let name: string;
    if (lower.startsWith("data-") || lower.startsWith("aria-")) name = lower;
    else if (ATTR[lower]) name = ATTR[lower];
    else if (/[-:]/.test(rawName)) name = camel(rawName);
    else name = rawName;
    if ((tag === "input" || tag === "select") && name === "value") name = "defaultValue";
    if (tag === "input" && name === "checked") name = "defaultChecked";
    if (tag === "option" && name === "selected") continue;
    if (!/^[A-Za-z_][\w.:-]*$/.test(name)) continue;
    out.push(value === null ? `${name}={true}` : `${name}=${JSON.stringify(value)}`);
  }
  return out.length ? ` ${out.join(" ")}` : "";
}

function toJsx(nodes: Node[], indent: string, pre = false): string {
  const lines: string[] = [];
  for (const n of nodes) {
    if (n.type === "text") {
      if (!pre && !n.text.trim()) {
        if (n.text.length && !/\n/.test(n.text)) lines.push(`${indent}{" "}`);
        continue;
      }
      lines.push(`${indent}{${JSON.stringify(pre ? n.text : n.text.replace(/\s+/g, " "))}}`);
      continue;
    }
    if (n.tag === "script") continue;
    const attrs = attrsJsx(n.tag, n.attrs);
    if (n.tag === "style") {
      lines.push(`${indent}<style${attrs}>{${JSON.stringify(n.raw ?? "")}}</style>`);
      continue;
    }
    if (n.tag === "textarea") {
      lines.push(`${indent}<textarea${attrs} defaultValue={${JSON.stringify(decode(n.raw ?? ""))}} />`);
      continue;
    }
    if (n.tag === "title") {
      lines.push(`${indent}<title>{${JSON.stringify(decode(n.raw ?? ""))}}</title>`);
      continue;
    }
    if (VOID.has(n.tag) || n.children.length === 0) {
      lines.push(`${indent}<${n.tag}${attrs} />`);
      continue;
    }
    lines.push(`${indent}<${n.tag}${attrs}>`);
    lines.push(toJsx(n.children, `${indent}  `, pre || n.tag === "pre"));
    lines.push(`${indent}</${n.tag}>`);
  }
  return lines.filter((l) => l !== "").join("\n");
}

function serializeHtml(nodes: Node[]): string {
  return nodes
    .map((n) => {
      if (n.type === "text") return n.text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
      const attrs = n.attrs.map(([k, v]) => (v === null ? ` ${k}` : ` ${k}="${v.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"`)).join("");
      if (n.raw !== undefined) return `<${n.tag}${attrs}>${n.raw}</${n.tag}>`;
      if (VOID.has(n.tag)) return `<${n.tag}${attrs}>`;
      return `<${n.tag}${attrs}>${serializeHtml(n.children)}</${n.tag}>`;
    })
    .join("");
}

function find(nodes: Node[], tag: string): Extract<Node, { type: "el" }> | null {
  for (const n of nodes) {
    if (n.type !== "el") continue;
    if (n.tag === tag) return n;
    const inner = find(n.children, tag);
    if (inner) return inner;
  }
  return null;
}

function collectScripts(nodes: Node[], into: Array<Extract<Node, { type: "el" }>>) {
  for (const n of nodes) {
    if (n.type !== "el") continue;
    if (n.tag === "script") into.push(n);
    else collectScripts(n.children, into);
  }
}

function componentName(el: Extract<Node, { type: "el" }>, used: Set<string>, index: number): string {
  const id = el.attrs.find(([k]) => k.toLowerCase() === "id")?.[1] ?? "";
  const cls = (el.attrs.find(([k]) => k.toLowerCase() === "class")?.[1] ?? "").split(/\s+/)[0] ?? "";
  const base = (id || (["header", "nav", "footer", "main", "aside"].includes(el.tag) ? el.tag : cls) || `section-${index + 1}`)
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join("");
  let name = /^[A-Z]/.test(base) ? base : `Section${base}`;
  if (!name || name === "Section") name = `Section${index + 1}`;
  let unique = name;
  for (let n = 2; used.has(unique) || ["App", "React"].includes(unique); n++) unique = `${name}${n}`;
  used.add(unique);
  return unique;
}

export function buildReactProject(html: string, projectName: string): Array<{ file: string; data: string }> {
  const doc = parseHtml(html);
  const head = find(doc, "head");
  const body = find(doc, "body") ?? ({ type: "el", tag: "body", attrs: [], children: doc.filter((n) => !(n.type === "el" && ["html", "head"].includes(n.tag))) } as Extract<Node, { type: "el" }>);

  const scripts: Array<Extract<Node, { type: "el" }>> = [];
  collectScripts(body.children, scripts);
  const headScripts: Array<Extract<Node, { type: "el" }>> = [];
  if (head) collectScripts(head.children, headScripts);
  const isJs = (s: Extract<Node, { type: "el" }>) => {
    const t = (s.attrs.find(([k]) => k.toLowerCase() === "type")?.[1] ?? "").toLowerCase();
    return !t || t === "text/javascript" || t === "module" || t === "application/javascript";
  };
  const srcOf = (s: Extract<Node, { type: "el" }>) => s.attrs.find(([k]) => k.toLowerCase() === "src")?.[1] ?? "";
  const allScripts = [...headScripts, ...scripts];
  const inline = allScripts.filter((s) => isJs(s) && !srcOf(s) && (s.raw ?? "").trim()).map((s) => s.raw ?? "");
  const external = allScripts.filter((s) => isJs(s) && srcOf(s)).map(srcOf);
  const dataScripts = allScripts.filter((s) => !isJs(s));

  // Keep the head (fonts, meta, CSS) exactly as written; JS moves to src/site-scripts.js.
  const headHtml = head ? serializeHtml(head.children.filter((n) => !(n.type === "el" && n.tag === "script"))) : '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">';
  const bodyAttrs = body.attrs.map(([k, v]) => (v === null ? ` ${k}` : ` ${k}="${v.replace(/"/g, "&quot;")}"`)).join("");

  // One component per top level part of the page; a single <main> wrapper is split one level deeper.
  type El = Extract<Node, { type: "el" }>;
  const topEls = body.children.filter((n): n is El => n.type === "el" && n.tag !== "script");
  const used = new Set<string>();
  const parts: Array<{ name: string; node: El; inMain: boolean }> = [];
  let mainEl: El | null = null;
  topEls.forEach((el, idx) => {
    if (el.tag === "main" && topEls.filter((e) => e.tag === "main").length === 1) {
      mainEl = el;
      el.children.filter((n): n is El => n.type === "el" && n.tag !== "script").forEach((child, j) => parts.push({ name: componentName(child, used, idx * 20 + j), node: child, inMain: true }));
    } else {
      parts.push({ name: componentName(el, used, idx), node: el, inMain: false });
    }
  });

  const files: Array<{ file: string; data: string }> = [];
  for (const p of parts) {
    files.push({
      file: `src/sections/${p.name}.jsx`,
      data: `export default function ${p.name}() {\n  return (\n${toJsx([p.node], "    ")}\n  );\n}\n`,
    });
  }
  const imports = parts.map((p) => `import ${p.name} from "./sections/${p.name}.jsx";`).join("\n");
  const before: string[] = [];
  const inside: string[] = [];
  const after: string[] = [];
  let seenMain = false;
  for (const p of parts) {
    if (p.inMain) { inside.push(`        <${p.name} />`); seenMain = true; }
    else (seenMain ? after : before).push(`      <${p.name} />`);
  }
  const m = mainEl as El | null;
  const mainOpen = m ? `      <main${attrsJsx("main", m.attrs)}>\n${inside.join("\n")}\n      </main>` : "";
  files.push({
    file: "src/App.jsx",
    data: `${imports}\n\nexport default function App() {\n  return (\n    <>\n${[...before, mainOpen, ...after].filter(Boolean).join("\n")}\n    </>\n  );\n}\n`,
  });
  files.push({
    file: "src/main.jsx",
    data: `import React from "react";\nimport { createRoot } from "react-dom/client";\nimport { flushSync } from "react-dom";\nimport App from "./App.jsx";\n\nconst root = createRoot(document.getElementById("root"));\nflushSync(() => root.render(<App />));\n// The page's own interactions (menus, sliders, counters) run once the sections are on screen.\nimport("./site-scripts.js");\n`,
  });
  files.push({
    file: "src/site-scripts.js",
    data: `// Scripts from the original page, run after React renders the sections.\nconst scripts = ${JSON.stringify(inline, null, 2)};\n\nconst addDoc = document.addEventListener.bind(document);\nconst addWin = window.addEventListener.bind(window);\ndocument.addEventListener = (type, fn, opts) => (type === "DOMContentLoaded" ? setTimeout(fn, 0) : addDoc(type, fn, opts));\nwindow.addEventListener = (type, fn, opts) => (type === "load" || type === "DOMContentLoaded" ? setTimeout(fn, 0) : addWin(type, fn, opts));\nfor (const code of scripts) {\n  try {\n    (0, eval)(code);\n  } catch (error) {\n    console.error("[site] script failed", error);\n  }\n}\ndocument.addEventListener = addDoc;\nwindow.addEventListener = addWin;\n\n// Inline handlers such as onclick, kept as data-nz-on* attributes by the converter.\nfor (const el of document.querySelectorAll("*")) {\n  for (const attr of [...el.attributes]) {\n    if (!attr.name.startsWith("data-nz-on")) continue;\n    const handler = new Function("event", attr.value);\n    el.addEventListener(attr.name.slice(10), (event) => handler.call(el, event));\n  }\n}\n`,
  });
  files.push({
    file: "index.html",
    data: `<!doctype html>\n<html lang="en">\n<head>\n${headHtml}\n${serializeHtml(dataScripts)}\n</head>\n<body${bodyAttrs}>\n<div id="root"></div>\n<script type="module" src="/src/main.jsx"></script>\n${external.map((src) => `<script defer src="${src.replace(/"/g, "&quot;")}"></script>`).join("\n")}\n</body>\n</html>\n`,
  });
  files.push({
    file: "package.json",
    data: JSON.stringify(
      {
        name: projectName,
        private: true,
        version: "1.0.0",
        type: "module",
        scripts: { dev: "vite", build: "vite build", preview: "vite preview" },
        dependencies: { react: "^18.3.1", "react-dom": "^18.3.1" },
        devDependencies: { vite: "^5.4.11", "@vitejs/plugin-react": "^4.3.4" },
      },
      null,
      2
    ),
  });
  files.push({
    file: "vite.config.js",
    data: `import { defineConfig } from "vite";\nimport react from "@vitejs/plugin-react";\n\nexport default defineConfig({ plugins: [react()] });\n`,
  });
  files.push({
    file: "README.md",
    data: `# ${projectName}\n\nA React (Vite) website built by Nizaam.ai.\n\n- \`npm install\` then \`npm run dev\` to work on it locally.\n- \`npm run build\` creates the \`dist\` folder that Vercel hosts.\n- Each part of the page lives in \`src/sections/\`.\n`,
  });
  files.push({ file: ".gitignore", data: "node_modules\ndist\n" });
  return files;
}
