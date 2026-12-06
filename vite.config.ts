import { defineConfig } from "vite";
import { resolve } from "path";

export default defineConfig({
  build: {
    outDir: "dist",
    /** distは手動で削除すること */
    emptyOutDir: false,
    rollupOptions: {
      input: {
        popup: resolve(__dirname, "src/popup.ts"),
        background: resolve(__dirname, "src/background.ts"),
        dashboard: resolve(__dirname, "src/dashboard.ts"),
        catalog: resolve(__dirname, "src/catalog.ts"),
      },
      output: {
        entryFileNames: "[name].js",
      },
    },
    sourcemap: true,
  },
  /** 本番 minify 時に debugger と debug 系 console を落とす（Logger.debug も DEV 外では不出） */
  esbuild: {
    drop: ["debugger"],
    pure: ["console.debug", "console.time", "console.timeLog", "console.timeEnd"],
  },
  resolve: {
    alias: {
      "@": resolve(__dirname, "./src"),
    },
  },
});
