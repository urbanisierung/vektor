// The loading strip of all games: what is going on, how much of it is done, and a way to stop it. As part of the page
// itself it is there before any script. No imports: src/start.ts takes the same markup.

/** Without scripts "Stop" is a plain link: the page it leads to loads nothing. */
export const MARKUP =
  '<div id="start" role="status"><p><span>Loading</span><b></b></p><i><u></u></i><a href="?stopped">Stop</a></div>';

// The light on the bar moves by itself, also while the page is busy.
export const STYLE = `
#start{position:fixed;z-index:35;left:50%;bottom:calc(1.25rem + env(safe-area-inset-bottom));transform:translateX(-50%);box-sizing:border-box;
width:min(26rem,calc(100vw - 2rem));display:grid;grid-template-columns:1fr auto;gap:.45rem 1rem;align-items:center;padding:.7rem .7rem .7rem 1rem;
border-radius:10px;background:rgb(5 8 12/90%);color:#eef3f8;font:14px/1.4 system-ui,sans-serif}
#start[hidden]{display:none}
#start p{margin:0;display:flex;justify-content:space-between;gap:1rem;font-variant-numeric:tabular-nums}
#start i{grid-row:2;position:relative;display:block;height:4px;border-radius:2px;overflow:hidden;background:#2b3442}
#start u{position:absolute;inset:0;background:#8fd0ff;transform-origin:0 0;transform:scaleX(0);transition:transform .3s}
#start i::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgb(255 255 255/55%),transparent);
animation:start-moves 1.4s linear infinite}
@keyframes start-moves{from{transform:translateX(-100%)}to{transform:translateX(100%)}}
#start a,.game-tools button{grid-row:1/3;grid-column:2;display:grid;place-items:center;min-width:44px;min-height:44px;box-sizing:border-box;padding:0 1rem;border-radius:7px;
background:#33415a;color:#fff;font:600 14px/1 system-ui,sans-serif;text-decoration:none}
.game-tools{position:fixed;z-index:35;right:calc(1rem + env(safe-area-inset-right));bottom:calc(1rem + env(safe-area-inset-bottom));display:flex;gap:.5rem}
.game-tools button{border:0;cursor:pointer}
.game-tools[hidden]{display:none}
#start a:hover,.game-tools button:hover{background:#435578}
`
  .trim()
  .replaceAll("\n", "");

/** @returns {import("vite-plus").Plugin} */
export function startPage() {
  return {
    name: "vektor-start",
    transformIndexHtml: () => [
      { tag: "style", children: STYLE, injectTo: "head" },
      {
        tag: "div",
        attrs: { id: "start", role: "status" },
        children: MARKUP.replace(/^<div[^>]*>|<\/div>$/g, ""),
        injectTo: "body-prepend",
      },
    ],
  };
}
