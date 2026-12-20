import { createHash } from "crypto";
import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Content Security Policy for the production single-file build.
 *
 * Scripts are allowed only by SHA-256 hash of the inlined bundle, so
 * 'unsafe-inline' is NOT granted for scripts. Styles keep 'unsafe-inline'
 * because React style attributes and the inlined stylesheet need it.
 *
 * frame-ancestors and other header-only directives are sent as HTTP headers
 * (see vercel.json). A meta tag cannot enforce them.
 */
function buildCsp(scriptHashes: string[], supabaseOrigin: string | null): string {
  const connect = supabaseOrigin ? supabaseOrigin : "https://*.supabase.co";
  return [
    "default-src 'self'",
    `script-src 'self' ${scriptHashes.join(" ")}`.trim(),
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob:",
    "media-src 'self' blob: data:",
    `connect-src 'self' ${connect}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

function cspPlugin(supabaseOrigin: string | null): Plugin {
  return {
    name: "pharma-lab-csp",
    apply: "build",
    // Run after vite-plugin-singlefile has inlined the bundle.
    enforce: "post",
    generateBundle(_options, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type !== "asset" || !file.fileName.endsWith(".html")) continue;

        let html = String(file.source);
        const hashes: string[] = [];

        html = html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/g, (match, attrs: string, body: string) => {
          if (/\ssrc\s*=/.test(attrs)) {
            // An external script would need its own allowance. Fail closed.
            this.error("Build produced an external <script src>. Inline it or extend the CSP deliberately.");
          }
          hashes.push(`'sha256-${createHash("sha256").update(body).digest("base64")}'`);
          return match;
        });

        const csp = buildCsp(hashes, supabaseOrigin);
        const head = "<head>";
        if (html.split(head).length !== 2) {
          this.error("index.html must contain exactly one <head> element for CSP injection.");
        }
        html = html.replace(
          head,
          `${head}\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />\n    <meta name="referrer" content="strict-origin-when-cross-origin" />`
        );
        file.source = html;
      }
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Only the public URL is read here, to narrow connect-src. Nothing is logged.
  const env = loadEnv(mode, __dirname, "VITE_");
  let supabaseOrigin: string | null = null;
  try {
    const url = new URL(env.VITE_SUPABASE_URL ?? "");
    if (url.protocol === "https:") supabaseOrigin = url.origin;
  } catch {
    supabaseOrigin = null;
  }

  return {
    plugins: [react(), tailwindcss(), viteSingleFile(), cspPlugin(supabaseOrigin)],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "src"),
      },
    },
    build: {
      // Production source maps would expose source to the public. Disabled explicitly.
      sourcemap: false,
    },
  };
});
