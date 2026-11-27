// O nama: sastojci u 3D-u (lazy). Popis i scena su povezani:
// prelazak/fokus na stavku popisa ili na objekt u sceni ističe isti sastojak, klik ili dodir ga zadrži.
// Bez WebGL-a ostaje samo popis.

export async function init(el, { ScrollTrigger, env }) {
  const canvas = el.querySelector("[data-ingr-canvas]");
  const stage = el.querySelector("[data-ingr-stage]");
  const buttons = [...el.querySelectorAll("[data-ingr]")];
  let scene = null;
  let locked = -1;

  // Oznake uz objekte u sceni
  const labels = buttons.map((b, i) => {
    const s = document.createElement("span");
    s.className = "ingr-tag";
    s.setAttribute("aria-hidden", "true");
    s.innerHTML = `<b>0${i + 1}</b>${b.querySelector("strong").textContent}`;
    stage.append(s);
    return s;
  });

  const setActive = (i) => {
    buttons.forEach((b, j) => {
      b.classList.toggle("is-active", j === i);
      b.setAttribute("aria-pressed", String(j === locked));
    });
    labels.forEach((l, j) => l.classList.toggle("is-active", j === i));
    el.classList.toggle("has-active", i >= 0);
    scene?.setActive(i);
  };

  buttons.forEach((b, i) => {
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("pointerenter", () => setActive(i));
    b.addEventListener("pointerleave", () => setActive(locked));
    b.addEventListener("focus", () => setActive(i));
    b.addEventListener("blur", () => setActive(locked));
    b.addEventListener("click", () => {
      locked = locked === i ? -1 : i;
      setActive(locked < 0 ? i : locked);
    });
  });

  try {
    const { createIngredientsScene } = await import("../three/ingredients-scene.js");
    scene = await createIngredientsScene(canvas, {
      env,
      labels,
      onHover: (i) => setActive(i < 0 ? locked : i),
      // Klik ili dodir na sastojak u sceni: zadrži ga odabranim (kao klik na stavku popisa); još jednom
      // ili u prazno ga otpusti. Mišem ostaje istaknut dok je pokazivač na njemu.
      onPick: (i, mouse) => {
        locked = i < 0 || locked === i ? -1 : i;
        setActive(locked < 0 && mouse ? i : locked);
      },
    });
    el.classList.add("is-3d");
    // Ulaz sastojaka i njihovih oznaka vodi sama scena: svaki naraste kad dođe u kadar.
    if (!env.reducedMotion) {
      ScrollTrigger.create({
        trigger: el,
        start: "top bottom",
        end: "bottom top",
        onUpdate: (self) => (scene.state.scroll = self.progress),
      });
    }
  } catch (err) {
    console.warn("[L'ADRIA] WebGL sastojci nisu dostupni, ostaje popis.", err);
    el.classList.add("is-flat");
  }

  return () => scene?.dispose();
}
