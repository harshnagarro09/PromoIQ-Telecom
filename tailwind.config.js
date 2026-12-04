/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"] },
      colors: {
        sidebar: "#0B1A2E",
        navy: { DEFAULT: "#0E2459", 50: "#EEF1F8", 100: "#DCE2F0", 700: "#0E2459", 800: "#0A1B44" },
        teal: { DEFAULT: "#1FA98A", 50: "#E8F7F2", 100: "#CDEFE4", 600: "#1FA98A", 700: "#178A70" },
        amber: { DEFAULT: "#F59E0B", 50: "#FFF7E6", 100: "#FDEBC8", 600: "#D97F06", 700: "#B45309" },
        danger: { DEFAULT: "#D64545", 50: "#FDECEC", 100: "#F9D4D4", 700: "#B03030" },
        info: { DEFAULT: "#2563EB", 50: "#EAF1FE", 100: "#D3E2FD", 700: "#1D4FBF" },
        page: "#F4F6F8",
        line: "#E5E7EB",
        ink: { DEFAULT: "#1A1A1A", muted: "#6B6B6B", faint: "#9A9A9A" },
      },
      borderRadius: { card: "10px" },
      fontSize: { label: ["11.5px", { lineHeight: "14px", letterSpacing: "0.04em" }] },
    },
  },
  plugins: [],
};
