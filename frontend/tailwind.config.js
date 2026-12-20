export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["Inter", "system-ui", "sans-serif"], urdu: ["Noto Nastaliq Urdu", "serif"], mono: ["JetBrains Mono", "monospace"] },
      colors: {
        ink: { 950: "#05070d", 900: "#080b14", 800: "#0d1220", 700: "#141b2d", 600: "#1c2540", 500: "#2a3558" },
        signal: { DEFAULT: "#ff3b4e", soft: "#ff6b7a" },
        amber2: "#ffa629", ok: "#2ee6a6", info: "#4da3ff",
      },
      keyframes: {
        pulseRing: { "0%": { transform: "scale(.8)", opacity: ".8" }, "100%": { transform: "scale(2.4)", opacity: "0" } },
        floaty: { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-6px)" } },
      },
      animation: { pulseRing: "pulseRing 1.8s ease-out infinite", floaty: "floaty 5s ease-in-out infinite" },
    },
  },
  plugins: [],
};
