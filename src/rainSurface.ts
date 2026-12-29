// Native SVG uses a bitmap backing store. Cap the longest edge in physical
// pixels, independently of display density. The outer view restores the size.
export function rainSurface(width: number, height: number, density: number) {
  const scale = Math.max(1, (Math.max(width, height) * density) / 2048);
  return { width: width / scale, height: height / scale, scale };
}
