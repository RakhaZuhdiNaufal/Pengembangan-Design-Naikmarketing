import { useEffect } from "react";

/** Smooth scroll + munculkan elemen .reveal saat ter-scroll. Dipakai landing & showcase. */
export default function useRevealOnScroll() {
  useEffect(() => {
    const root = document.documentElement;
    root.style.scrollBehavior = "smooth";
    root.classList.add("js-reveal");

    // Sapuan, bukan IntersectionObserver: IO tidak memanggil callback kalau
    // elemen melompat dari bawah layar ke atas layar (anchor nav), sehingga
    // konten yang terlewat akan tersembunyi selamanya.
    const sweep = () => {
      const batas = window.innerHeight * 0.88;
      for (const el of document.querySelectorAll(".reveal:not(.in-view)")) {
        if (el.getBoundingClientRect().top < batas) el.classList.add("in-view");
      }
    };

    let queued = 0;
    const jadwalkan = () => {
      if (queued) return;
      queued = requestAnimationFrame(() => {
        queued = 0;
        sweep();
      });
    };

    sweep();
    window.addEventListener("scroll", jadwalkan, { passive: true });
    window.addEventListener("resize", jadwalkan);

    // Section di-lazy-load, jadi elemen .reveal baru muncul belakangan.
    const mo = new MutationObserver(jadwalkan);
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      root.style.scrollBehavior = "";
      root.classList.remove("js-reveal");
      if (queued) cancelAnimationFrame(queued);
      window.removeEventListener("scroll", jadwalkan);
      window.removeEventListener("resize", jadwalkan);
      mo.disconnect();
    };
  }, []);
}
