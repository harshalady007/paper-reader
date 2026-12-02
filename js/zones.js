// Left 30% = prev; centre band (30–70% x, 20–80% y) = menu; rest = next.
export function zoneFor(x, y, w, h) {
  const fx = x / w, fy = y / h;
  if (fx < 0.3) return 'prev';
  if (fx <= 0.7 && fy >= 0.2 && fy <= 0.8) return 'menu';
  return 'next';
}
export function swipeAction(dx, dy) {
  if (Math.abs(dx) <= 40 || Math.abs(dx) <= Math.abs(dy)) return null;
  return dx < 0 ? 'next' : 'prev';
}
