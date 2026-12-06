import { defineConfig } from "vite";
import { resolve } from "path";

export default defineConfig({
  build: {
    outDir: "dist",
    /** distは手動で削除すること */
    emptyOutDir: false,
    rollupOptions: {
      input: {
        content: resolve(__dirname, "src/content.ts"),
      },
      output: {
        entryFileNames: "[name].js",
        /** true:import構文を使用しない */
        inlineDynamicImports: true,
        format: "iife",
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
