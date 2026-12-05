import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

const root = process.cwd();

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: "@/", replacement: `${root}/` },
      {
        find: "next/image",
        replacement: path.join(root, "tests/mocks/next-image.tsx"),
      },
      {
        find: "next/link",
        replacement: path.join(root, "tests/mocks/next-link.tsx"),
      },
      {
        find: "next/script",
        replacement: path.join(root, "tests/mocks/next-script.tsx"),
      },
      {
        find: "next/navigation",
        replacement: path.join(root, "tests/mocks/next-navigation.ts"),
      },
      {
        find: "motion/react",
        replacement: path.join(root, "tests/mocks/motion.tsx"),
      },
    ],
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/unit/**/*.test.{ts,tsx}", "tests/integration/**/*.test.ts"],
    css: false,
    restoreMocks: true,
  },
});
