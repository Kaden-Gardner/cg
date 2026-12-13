import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        page: "#faf7f0",
        surface: "#ffffff",
        accent: "#eef5fc",
        navy: "#0f2544",
        royal: "#1e4b8f",
        sky: "#6cb4e8",
        gold: "#c99636",
        fire: "#e46f3a",
        ink: "#1c2b3e",
        muted: "#5a6b80",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "Plus Jakarta Sans", "sans-serif"],
        serif: ["var(--font-serif)", "Fraunces", "Georgia", "serif"],
        hand: ["var(--font-hand)", "Caveat", "cursive"],
      },
      boxShadow: {
        cozy: "0 12px 32px -12px rgba(15, 37, 68, 0.09)",
      },
    },
  },
  plugins: [],
};

export default config;
