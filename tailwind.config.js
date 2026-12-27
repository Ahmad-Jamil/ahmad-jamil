/** @type {import('tailwindcss').Config} */
// Design tokens. Neutral paper, ink text, one petrol-green accent.
// Key names are kept from the previous theme so admin screens restyle without edits.
module.exports = {
  content: [
    "./public/index.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        app: {
          bg: "#F6F6F3",         // paper
          surface: "#FFFFFF",
          muted: "#EEEFEC",      // quiet fills
          border: "#DCDDD9",     // rules
          text: "#16181D",       // ink
          textMuted: "#5B616E",  // secondary text (AA on paper)
          brand: "#0E5E58",      // petrol green
          brandHover: "#0A4A45",
          brandSoft: "#E2EEEC",
          accent: "#0E5E58",
        },
      },
      fontFamily: {
        sans: ["Geist", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica", "Arial", "sans-serif"],
        display: ["Newsreader", "ui-serif", "Georgia", "Cambria", "Times New Roman", "serif"],
      },
      boxShadow: {
        "soft": "0 1px 2px rgba(22, 24, 29, 0.04), 0 8px 24px -12px rgba(22, 24, 29, 0.10)",
        "brand-glow": "0 8px 24px -10px rgba(14, 94, 88, 0.45)",
      },
      maxWidth: {
        page: "72rem",
      },
    },
  },
  plugins: [],
}
