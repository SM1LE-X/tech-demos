export type SceneTelemetryMessage =
  | {
      source: "grok5-scene-forge";
      paneId: string;
      type: "ready";
      width: number;
      height: number;
    }
  | {
      source: "grok5-scene-forge";
      paneId: string;
      type: "fps";
      fps: number;
      frameMs: number;
    }
  | {
      source: "grok5-scene-forge";
      paneId: string;
      type: "error";
      message: string;
      line?: number;
      col?: number;
    };

export const THREE_RUNTIME_MARKER = "<!-- THREE_RUNTIME -->";

const CDN_THREE_SCRIPT_REGEX =
  /<script[^>]+src=["'][^"']*three(?:.min|.module|.core)?.js[^"']*["'][^>]*><\/script>/gi;

/**
 * Extracts a standalone HTML document from raw model output,
 * stripping markdown code fences or prose wrappers if present.
 */
export function extractHtmlFromModelOutput(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:html)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;

  const docStart = candidate.search(/<!doctype\s+html|<html/i);
  const htmlEnd = candidate.search(/<\/html>/i);

  if (docStart !== -1 && htmlEnd !== -1) {
    return candidate.slice(docStart, htmlEnd + "</html>".length).trim();
  }
  if (docStart !== -1) {
    return candidate.slice(docStart).trim();
  }
  return candidate;
}

/**
 * Builds the telemetry & error bridge injected into sandboxed iframes.
 * Uses opaque-origin postMessage ("*") because sandbox="allow-scripts"
 * omits allow-same-origin by design.
 */
function buildBridgeScript(paneId: string): string {
  const safePaneId = JSON.stringify(paneId);
  return `<script data-grok-bridge="true">
(function () {
  var PANE_ID = ${safePaneId};
  function send(payload) {
    try {
      payload.source = "grok5-scene-forge";
      payload.paneId = PANE_ID;
      window.parent.postMessage(payload, "*");
    } catch (_) {}
  }

  window.addEventListener("error", function (event) {
    send({
      type: "error",
      message: event && event.message ? String(event.message) : "Unhandled runtime error",
      line: event && event.lineno ? event.lineno : undefined,
      col: event && event.colno ? event.colno : undefined
    });
  });

  window.addEventListener("unhandledrejection", function (event) {
    var reason = event && event.reason ? (event.reason.message || String(event.reason)) : "Unhandled promise rejection";
    send({ type: "error", message: reason });
  });

  var origConsoleError = console.error;
  console.error = function () {
    try {
      var msg = Array.prototype.slice.call(arguments).map(function (a) {
        return typeof a === "string" ? a : (a && a.message ? a.message : String(a));
      }).join(" ");
      if (msg && msg.indexOf("THREE.WebGL") !== -1 || msg.indexOf("WebGL") !== -1 || msg.indexOf("Shader") !== -1) {
        send({ type: "error", message: msg.slice(0, 280) });
      }
    } catch (_) {}
    if (origConsoleError) return origConsoleError.apply(console, arguments);
  };

  var frames = 0;
  var lastTime = performance.now();
  var sentReady = false;
  var origRaf = window.requestAnimationFrame;

  if (origRaf) {
    window.requestAnimationFrame = function (cb) {
      return origRaf.call(window, function (ts) {
        frames++;
        if (!sentReady) {
          sentReady = true;
          send({ type: "ready", width: window.innerWidth, height: window.innerHeight });
        }
        var now = performance.now();
        var elapsed = now - lastTime;
        if (elapsed >= 450) {
          var fps = Math.round((frames * 1000) / elapsed);
          var frameMs = Number((elapsed / frames).toFixed(1));
          send({ type: "fps", fps: Math.min(fps, 240), frameMs: frameMs });
          frames = 0;
          lastTime = now;
        }
        return cb(ts);
      });
    };
  }

  window.addEventListener("load", function () {
    setTimeout(function () {
      if (!sentReady) {
        sentReady = true;
        send({ type: "ready", width: window.innerWidth, height: window.innerHeight });
      }
    }, 300);
  });
})();
</script>`;
}

/**
 * Prepares scene HTML for rendering inside <iframe sandbox="allow-scripts" srcdoc="...">.
 * Rewrites runtime markers or CDN Three.js links to the local /vendor/three.bundle.js
 * and injects the telemetry/error postMessage bridge.
 */
export function prepareIframeSrcDoc(
  rawHtml: string,
  options: { paneId: string; origin: string }
): string {
  const cleanOrigin = options.origin.replace(/\/$/, "");
  const localThreeTag = `<script src="${cleanOrigin}/vendor/three.bundle.js"></script>`;
  const bridgeTag = buildBridgeScript(options.paneId);

  let html = rawHtml;

  if (html.includes(THREE_RUNTIME_MARKER)) {
    html = html.replace(THREE_RUNTIME_MARKER, localThreeTag);
  } else if (CDN_THREE_SCRIPT_REGEX.test(html)) {
    html = html.replace(CDN_THREE_SCRIPT_REGEX, localThreeTag);
  } else if (!html.includes("/vendor/three.bundle.js")) {
    if (/<head[^>]*>/i.test(html)) {
      html = html.replace(/<head[^>]*>/i, (m) => `${m}\n  ${localThreeTag}`);
    } else {
      html = `${localThreeTag}\n${html}`;
    }
  }

  if (/<head[^>]*>/i.test(html)) {
    html = html.replace(/<head[^>]*>/i, (m) => `${m}\n  ${bridgeTag}`);
  } else {
    html = `${bridgeTag}\n${html}`;
  }

  return html;
}

/**
 * Produces a standalone, offline-capable .html export by inlining the
 * bundled Three.js runtime when provided (or falling back to a CDN tag).
 */
export function buildStandaloneExportHtml(
  rawHtml: string,
  inlinedThreeBundle?: string
): string {
  const runtimeTag = inlinedThreeBundle
    ? `<script>${inlinedThreeBundle}</script>`
    : `<script src="https://unpkg.com/three@0.188.0/build/three.min.js"></script>`;

  if (rawHtml.includes(THREE_RUNTIME_MARKER)) {
    return rawHtml.replace(THREE_RUNTIME_MARKER, runtimeTag);
  }
  if (/<head[^>]*>/i.test(rawHtml)) {
    return rawHtml.replace(/<head[^>]*>/i, (m) => `${m}\n  ${runtimeTag}`);
  }
  return `${runtimeTag}\n${rawHtml}`;
}

export function isSceneTelemetryMessage(
  data: unknown
): data is SceneTelemetryMessage {
  if (!data || typeof data !== "object") return false;
  const msg = data as Record<string, unknown>;
  return (
    msg.source === "grok5-scene-forge" &&
    typeof msg.paneId === "string" &&
    (msg.type === "ready" || msg.type === "fps" || msg.type === "error")
  );
}
