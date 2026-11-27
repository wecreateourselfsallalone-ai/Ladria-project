// Naslovne fotografije članaka: img/blog/<id>.webp (pripremljeno s _alati/slike.mjs,
// izvori u _alati/slike-mapa.json). Vraća <svg> s fotografijom, da postojeći stilovi
// (zum pri prelasku mišem, maske pri otkrivanju) rade kao i prije.

export function cover(article) {
  return `<svg class="cover" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <image href="img/blog/${article.id}.webp" x="0" y="0" width="400" height="300" preserveAspectRatio="xMidYMid slice" decoding="async"/>
  </svg>`;
}
