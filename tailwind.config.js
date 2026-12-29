// Token warna disamakan dengan frontend-user agar tampilan konsisten
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)",
        "bg-panel": "var(--bg-panel)",
        "bg-elev": "var(--bg-elev)",
        "bg-deep": "var(--bg-deep)",
        border: "var(--border)",
        "border-strong": "var(--border-strong)",
        text: "var(--text)",
        "text-mut": "var(--text-muted)",
        "text-dim": "var(--text-dim)",
        accent: "var(--accent)",
        "accent-h": "var(--accent-hover)",
        "accent-sm": "var(--accent-soft)",
        "accent-d": "var(--accent-deep)",
        // Warna status pakai kanal RGB supaya modifier opasitas (bg-ok/15) berfungsi
        ok: "rgb(var(--ok) / <alpha-value>)",
        warn: "rgb(var(--warn) / <alpha-value>)",
        bad: "rgb(var(--bad) / <alpha-value>)",
      },
      // Teks aksen dipisah dari latar aksen supaya tetap terbaca di tema gelap
      textColor: { accent: "var(--accent-text)" },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "Consolas", "monospace"],
      },
      boxShadow: {
        panel: "0 4px 20px -4px rgba(0,0,0,0.25)",
        glow: "0 0 20px var(--accent-soft)",
      },
      animation: {
        "fade-in": "fade-in 0.2s ease-out both",
        "slide-up": "slide-up 0.25s cubic-bezier(0.16,1,0.3,1) both",
      },
      keyframes: {
        "fade-in": { "0%": { opacity: 0 }, "100%": { opacity: 1 } },
        "slide-up": {
          "0%": { transform: "translateY(12px)", opacity: 0 },
          "100%": { transform: "translateY(0)", opacity: 1 },
        },
      },
    },
  },
  plugins: [],
};
