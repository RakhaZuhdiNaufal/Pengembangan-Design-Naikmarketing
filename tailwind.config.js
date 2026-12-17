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
        text: "var(--text)",
        "text-mut": "var(--text-muted)",
        "text-dim": "var(--text-dim)",
        accent: "var(--accent)",
        "accent-h": "var(--accent-hover)",
        "accent-sm": "var(--accent-soft)",
        "accent-on": "var(--accent-on)",

        // Aksen sekunder (oranye) dari konsep Design Feeds.
        accent2: "var(--accent2)",
        "accent2-h": "var(--accent2-hover)",
        "accent2-sm": "var(--accent2-soft)",
        "accent2-on": "var(--accent2-on)",
        success: "var(--success)",

        // Palet "Atelier Editorial" — dipakai halaman login studio.
        // Warna literal (bukan var tema) karena halaman itu terang permanen.
        paper: "#F7F5F0",
        "paper-elevated": "#FFFFFF",
        "paper-muted": "#EFECE4",
        ink: "#161615",
        "ink-muted": "#5C5A55",
        hairline: "#DEDAD0",
        cobalt: "#1D4ED8",
        "cobalt-hover": "#1E40AF",
      },
      fontFamily: {
        sans: ["Geist", "Inter", "system-ui", "sans-serif"],
        mono: ['"Space Mono"', '"JetBrains Mono"', "Consolas", "monospace"],
        // headline = judul studio (konsep Design Feeds).
        headline: ['"Space Grotesk"', "system-ui", "sans-serif"],
        // display & jakarta tetap Outfit / Plus Jakarta Sans: dipakai
        // halaman login Atelier Editorial, yang punya identitas sendiri.
        display: ["Outfit", "system-ui", "sans-serif"],
        jakarta: ['"Plus Jakarta Sans"', "system-ui", "sans-serif"],
      },
      // `text-accent` sengaja TIDAK memakai warna `accent`. Latar tombol harus
      // gelap (teks putih di atasnya), sedangkan teks aksen di atas latar gelap
      // harus terang — dua syarat yang mustahil dipenuhi satu warna. Override di
      // sini memperbaiki ke-155 pemakaian `text-accent` sekaligus; `bg-accent`
      // dan `border-accent` tetap memakai `accent`.
      textColor: {
        accent: "var(--accent-text)",
      },
      // Skala sudut dari konsep.
      borderRadius: {
        sm: "6px",
        DEFAULT: "10px",
        md: "12px",
        lg: "16px",
        xl: "20px",
      },
      boxShadow: {
        panel: "0 4px 20px -4px rgba(0,0,0,0.25)",
        glow: "0 0 20px var(--accent-soft)",
        "glow-strong": "0 0 32px var(--accent), 0 0 60px var(--accent-soft)",
      },
      animation: {
        "fade-in": "fade-in 0.3s ease-out both",
        "slide-up": "slide-up 0.35s cubic-bezier(0.16,1,0.3,1) both",
        flash: "flash 0.5s ease-out",
      },
      keyframes: {
        "fade-in": { "0%": { opacity: 0 }, "100%": { opacity: 1 } },
        "slide-up": {
          "0%": { transform: "translateY(20px)", opacity: 0 },
          "100%": { transform: "translateY(0)", opacity: 1 },
        },
        flash: {
          "0%": { backgroundColor: "var(--accent-soft)" },
          "100%": { backgroundColor: "transparent" },
        },
      },
    },
  },
  plugins: [],
};
