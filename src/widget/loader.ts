/**
 * The script a shop adds to its website (built to public/widget.js, see package.json):
 *
 *   <script src="https://…/widget.js" data-key="pk_…" async></script>
 *
 * It only draws the round chat button. The chat itself is a page of ShelfTalk in an iframe
 * that loads on the first click, so the shop's website stays fast and neither side can touch
 * the other's styles or data. Keep it small and free of dependencies.
 */
import { textOn } from "@/core/widget/color";

type Config = { color: string; position: "left" | "right"; botName: string; language: string };

const CSS = `
:host{all:initial}
*{box-sizing:border-box}
button{position:fixed;bottom:20px;width:56px;height:56px;border:0;border-radius:50%;padding:14px;
background:var(--c);color:var(--t);cursor:pointer;z-index:2147483001;
box-shadow:0 4px 16px rgb(0 0 0/.25);transition:transform .15s}
button:hover{transform:scale(1.06)}
button:focus-visible{outline:3px solid var(--c);outline-offset:3px;box-shadow:0 0 0 3px #fff}
svg{display:block;width:28px;height:28px;fill:none;stroke:currentColor;stroke-width:2;
stroke-linecap:round;stroke-linejoin:round}
.panel{position:fixed;bottom:88px;width:380px;height:min(600px,calc(100vh - 108px));
max-width:calc(100vw - 40px);border-radius:16px;overflow:hidden;background:#fff;z-index:2147483000;
box-shadow:0 12px 40px rgb(0 0 0/.25);animation:in .18s ease-out}
.right{right:20px}.left{left:20px}
[hidden]{display:none!important}
iframe{display:block;width:100%;height:100%;border:0;color-scheme:light}
@keyframes in{from{opacity:0;transform:translateY(12px)}}
@media(max-width:639.9px){
.panel{inset:0;width:100%;height:100%;max-width:none;border-radius:0}
.open button{display:none}}
@media(prefers-reduced-motion:reduce){button,.panel{transition:none;animation:none}}
@media print{:host{display:none}}`;

const ICONS = {
  chat: "M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.7A8.4 8.4 0 1 1 21 11.5z",
  close: "M18 6 6 18M6 6l12 12",
};
const LABELS: Record<string, { open: string; close: string }> = {
  en: { open: "Open chat", close: "Close chat" },
  bn: { open: "চ্যাট খুলুন", close: "চ্যাট বন্ধ করুন" },
};

const script = (document.currentScript ??
  document.querySelector("script[data-key][src*='widget.js']")) as HTMLScriptElement | null;
const key = script?.dataset.key;
const loaded = window as unknown as { __shelftalk?: boolean };

if (!script || !key) console.warn("[ShelfTalk] Add data-key to the script tag.");
else if (!loaded.__shelftalk) {
  loaded.__shelftalk = true;
  void start(new URL(script.src).origin, key);
}

async function start(base: string, key: string) {
  let config: Config;
  try {
    const response = await fetch(`${base}/api/widget/config?key=${encodeURIComponent(key)}`);
    if (!response.ok) throw new Error();
    config = (await response.json()) as Config;
  } catch {
    // The browser hides the reason when this website isn't allowed, so name the likely causes.
    console.warn(
      `[ShelfTalk] The chat can't start on ${location.origin}. Check the key and add this website under Widget → Allowed websites.`,
    );
    return;
  }
  if (document.body) draw(base, key, config);
  else document.addEventListener("DOMContentLoaded", () => draw(base, key, config));
}

function draw(base: string, key: string, { color, position, botName, language }: Config) {
  const label = LABELS[language] ?? LABELS.en!;
  const host = document.createElement("shelftalk-widget");
  const root = host.attachShadow({ mode: "open" });
  addStyles(root);

  const wrap = document.createElement("div");
  wrap.style.setProperty("--c", color);
  wrap.style.setProperty("--t", textOn(color));
  const button = document.createElement("button");
  button.type = "button";
  button.className = position;
  const panel = document.createElement("div");
  panel.className = `panel ${position}`;
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", botName);
  wrap.append(button, panel);
  root.append(wrap);

  let frame: HTMLIFrameElement | null = null;
  let pageOverflow = "";
  const phone = window.matchMedia("(max-width:639.9px)");

  const render = (open: boolean) => {
    button.replaceChildren(icon(open ? ICONS.close : ICONS.chat));
    button.setAttribute("aria-label", `${open ? label.close : label.open}: ${botName}`);
    button.setAttribute("aria-expanded", String(open));
  };

  const focusChat = () => {
    if (panel.hidden || !frame) return;
    frame.focus();
    frame.contentWindow?.postMessage({ type: "shelftalk:open" }, base);
  };

  const toggle = (open: boolean) => {
    if (open !== panel.hidden) return;
    panel.hidden = !open;
    wrap.className = open ? "open" : "";
    render(open);
    const page = document.documentElement.style;
    if (open && phone.matches) {
      pageOverflow = page.overflow;
      page.overflow = "hidden"; // the shop must not scroll behind the full-screen chat
    } else if (!open) page.overflow = pageOverflow;
    fitKeyboard();

    if (!open) return button.focus();
    if (frame) return focusChat();
    frame = document.createElement("iframe");
    frame.title = botName;
    frame.src = `${base}/embed/${encodeURIComponent(key)}`;
    frame.onload = focusChat;
    panel.append(frame);
  };

  // iPhones keep the page size when the keyboard opens, which would cover the text box.
  const view = window.visualViewport;
  const fitKeyboard = () => {
    const full = phone.matches && !panel.hidden && view && view.scale === 1;
    panel.style.height = full ? `${view.height}px` : "";
    panel.style.top = full ? `${view.offsetTop}px` : "";
  };
  view?.addEventListener("resize", fitKeyboard);
  view?.addEventListener("scroll", fitKeyboard);

  button.onclick = () => toggle(panel.hidden);
  wrap.onkeydown = (event) => {
    if (event.key === "Escape") toggle(false);
  };
  window.addEventListener("message", (event) => {
    if (
      event.origin === base &&
      event.source === frame?.contentWindow &&
      event.data?.type === "shelftalk:close"
    )
      toggle(false);
  });

  render(false);
  document.body.append(host);
}

/** A constructed stylesheet also works on websites whose CSP forbids inline styles. */
function addStyles(root: ShadowRoot) {
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
    root.adoptedStyleSheets = [sheet];
  } catch {
    const style = document.createElement("style");
    style.textContent = CSS;
    root.append(style);
  }
}

function icon(path: string): SVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const shape = document.createElementNS(ns, "path");
  shape.setAttribute("d", path);
  svg.append(shape);
  return svg;
}
