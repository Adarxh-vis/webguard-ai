import path from "node:path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Load env vars from `.env`, `.env.local`, `.env.[mode]`, `.env.[mode].local`
  const env = loadEnv(mode, process.cwd(), "");

  return {
    plugins: [react()],

    // -------------------------
    // Path Aliases
    // -------------------------
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },

    // -------------------------
    // Dev Server
    // -------------------------
    server: {
      port: 5173,
      strictPort: false,
      host: true, // expose on LAN (useful for testing on phone)
      open: false,

      // Proxy API + WebSocket requests to backend during dev.
      // This avoids CORS issues and mirrors production routing.
      proxy: {
        "/api": {
          target: env.VITE_API_URL || "http://localhost:8000",
          changeOrigin: true,
          secure: false,
        },
        "/ws": {
          target: env.VITE_WS_URL || "ws://localhost:8000",
          ws: true,
          changeOrigin: true,
        },
      },
    },

    // -------------------------
    // Production Build
    // -------------------------
    build: {
      target: "es2022",
      outDir: "dist",
      sourcemap: mode !== "production",
      minify: "esbuild",
      cssMinify: true,
      chunkSizeWarningLimit: 800,

      // Manual chunk splitting — keeps initial bundle small.
      // Charts (recharts + d3) are the heaviest deps.
      rollupOptions: {
        output: {
          manualChunks: {
            // React core — loaded on every page
            "react-vendor": ["react", "react-dom", "react-router-dom"],

            // Data layer
            "query-vendor": ["@tanstack/react-query", "axios", "zod"],

            // Charts — lazy loaded only on dashboard
            "chart-vendor": ["recharts"],

            // UI primitives — small, shared
            "ui-vendor": [
              "@radix-ui/react-dialog",
              "@radix-ui/react-dropdown-menu",
              "@radix-ui/react-select",
              "@radix-ui/react-tabs",
              "@radix-ui/react-tooltip",
              "@radix-ui/react-switch",
              "@radix-ui/react-separator",
              "@radix-ui/react-progress",
              "@radix-ui/react-alert-dialog",
              "@radix-ui/react-popover",
              "@radix-ui/react-scroll-area",
              "@radix-ui/react-radio-group",
              "@radix-ui/react-checkbox",
              "@radix-ui/react-label",
              "@radix-ui/react-avatar",
            ],
          },
        },
      },
    },

    // -------------------------
    // Preview Server (for `npm run preview`)
    // -------------------------
    preview: {
      port: 4173,
      strictPort: false,
      host: true,
    },

    // -------------------------
    // Dependency Optimization
    // -------------------------
    optimizeDeps: {
      include: [
        "react",
        "react-dom",
        "react-router-dom",
        "@tanstack/react-query",
        "axios",
        "zod",
        "clsx",
        "tailwind-merge",
        "date-fns",
        "lucide-react",
      ],
      exclude: ["@tanstack/react-query-devtools"],
    },

    // -------------------------
    // Vitest config lives here too (single source of truth)
    // -------------------------
    test: {
      globals: true,
      environment: "jsdom",
      setupFiles: ["./tests/setup.ts"],
      css: true,
      coverage: {
        provider: "v8",
        reporter: ["text", "html", "lcov"],
        exclude: [
          "node_modules/",
          "tests/",
          "**/*.d.ts",
          "**/*.config.*",
          "**/main.tsx",
          "**/vite-env.d.ts",
        ],
      },
      include: ["src/**/*.{test,spec}.{ts,tsx}", "tests/**/*.{test,spec}.{ts,tsx}"],
    },
  };
});