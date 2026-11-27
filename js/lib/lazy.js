// Poziva load() jednom, kad element dođe blizu viewporta.
// rootMargin određuje koliko ranije (npr. "100% 0px" = jedan ekran prije).

export function whenNear(el, load, { rootMargin = "100% 0px" } = {}) {
  if (!("IntersectionObserver" in window)) {
    load();
    return () => {};
  }

  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        load();
      }
    },
    { rootMargin }
  );
  io.observe(el);
  return () => io.disconnect();
}

// Prati je li element vidljiv; 3D scene ga koriste da pauziraju render izvan ekrana.
export function watchVisibility(el, onChange, { rootMargin = "0px" } = {}) {
  const io = new IntersectionObserver(([entry]) => onChange(entry.isIntersecting), { rootMargin });
  io.observe(el);
  return () => io.disconnect();
}
