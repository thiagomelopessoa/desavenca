// Respeita quem pediu menos movimento nas configurações do sistema.
const query = window.matchMedia('(prefers-reduced-motion: reduce)');

export function prefersReducedMotion() {
  return query.matches;
}
