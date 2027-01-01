// Approximate exterior envelopes in metres. Seats and speeds are game limits.
export const fleet = [
  ['Hyundai Avante', 'sedan', 4.71, 1.83, 1.42, 4, 40],
  ['Hyundai Sonata', 'sedan', 4.91, 1.86, 1.45, 4, 42],
  ['Hyundai Grandeur', 'sedan', 5.04, 1.88, 1.46, 4, 40],
  ['Hyundai Tucson', 'suv', 4.64, 1.86, 1.67, 4, 35],
  ['Hyundai Santa Fe', 'suv', 4.83, 1.9, 1.77, 6, 36],
  ['Kia K3', 'sedan', 4.64, 1.8, 1.44, 4, 38],
  ['Kia K5', 'sedan', 4.91, 1.86, 1.45, 4, 42],
  ['Kia Sportage', 'suv', 4.66, 1.87, 1.66, 4, 35],
  ['Kia Sorento', 'suv', 4.81, 1.9, 1.7, 6, 36],
  ['Kia Carnival', 'van', 5.16, 2, 1.77, 6, 34],
  ['Renault Samsung SM3', 'sedan', 4.62, 1.81, 1.48, 4, 35],
  ['Renault Samsung SM5', 'sedan', 4.89, 1.86, 1.49, 4, 38],
  ['Renault Samsung SM6', 'sedan', 4.85, 1.87, 1.46, 4, 40],
  ['Renault Samsung QM6', 'suv', 4.68, 1.84, 1.68, 4, 35],
  ['Renault Korea Arkana', 'cross', 4.57, 1.82, 1.57, 4, 37],
  ['K151 Raycolt • Command', 'tactical', 4.9, 2.19, 2.3, 4, 30],
  ['K153 • Recon', 'tactical', 4.9, 2.19, 2.34, 4, 32],
  ['K311A1 • Utility', 'cargo', 5.46, 2.18, 2.45, 6, 26],
  ['K511 • Logistics', 'cargo', 6.8, 2.5, 2.9, 8, 23],
  ['K312 • Ambulance', 'ambulance', 5.46, 2.18, 2.53, 4, 26],
  ['K808 • APC', 'apc', 7.2, 2.7, 2.4, 8, 25],
  ['K21 • IFV', 'tracked', 6.9, 3.4, 2.6, 6, 19],
  ['K2 Black Panther', 'tank', 7.5, 3.6, 2.4, 3, 19],
  ['K1 • Combat engineer', 'engineer', 7.4, 3.6, 2.6, 3, 15],
  ['KUH-1 Surion', 'helicopter', 15, 2.65, 4.5, 8, 68],
  ['Coastal yacht', 'yacht', 12, 3.6, 4.3, 6, 18],
  ['Motor launch', 'launch', 6, 2.4, 1.8, 4, 28],
  ['Passenger catamaran', 'passenger', 17, 5, 4.8, 10, 20],
  ['Seongsan ↔ Cheonjin', 'ferry', 26, 8, 7, 12, 28],
  ['Landing craft', 'landing', 13, 4.3, 3, 8, 16],
  ['Coastal patrol', 'patrol', 16, 4.2, 4.6, 6, 28],
].map(([name, style, length, width, height, seats, speed], id) => ({
  id,
  name,
  style,
  length,
  width,
  height,
  seats,
  speed,
  boat: id >= 25,
  air: id === 24,
  military: (id >= 15 && id < 25) || id > 28,
}))
export const drones = [
  ['Pocket quad', 0.36, 15, 110, 260],
  ['Recon quad', 0.72, 24, 165, 480],
  ['Survey hex', 1.1, 13, 200, 600],
  ['Field UAV', 1.8, 32, 170, 850],
  ['Fixed wing', 5, 42, 260, 1500],
].map(([name, span, speed, seconds, range], id) => ({ id, name, span, speed, seconds, range }))
export const ports = [
  { name: 'Seongsan Port', pierStart: 0, x: 79985, z: 14140, dir: -1, yaw: 0 },
  { name: 'Cheonjin Port', pierStart: 6, x: 81582, z: 11962, dir: 1, yaw: Math.PI },
]
export const sailing = [
  [79892, 14046],
  [79900, 14001],
  [80020, 13785],
  [80024, 13490],
  [80506, 12880],
  [81112, 12359],
  [81294, 12144],
  [81363, 12072],
  [81408, 12050],
  [81429, 12081],
]
export const weapons = [
  ['K2 • Rifle', 30, 110, 26, 1.55, 'rifle', 260],
  ['K1A • Carbine', 32, 82, 19, 1.35, 'rifle', 185],
  ['M14 • Marksman', 12, 330, 58, 2.6, 'heavy', 370],
  ['K5 • Sidearm', 15, 210, 24, 1.3, 'light', 115],
  ['K14 • Sniper', 5, 960, 88, 4, 'heavy', 500],
  ['MP5 • SMG', 30, 75, 21, 1.3, 'light', 135],
  ['870 • Shotgun', 6, 780, 99, 1.18, 'shell', 36],
  ['K3 • LMG', 70, 105, 28, 1.45, 'rifle', 285],
  ['Field knife', 1, 470, 52, 1, '', 2.2],
].map(([name, ammo, delay, power, zoom, calibre, range], id) => ({
  id,
  name,
  ammo,
  delay,
  power,
  zoom,
  calibre,
  range,
}))
export const items = {
  light: 'Pistol ammo',
  rifle: 'Rifle ammo',
  heavy: 'Marksman ammo',
  shell: 'Shells',
  kit: 'First aid',
  boost: 'Energy drink',
  frag: 'Frag grenade',
  smoke: 'Smoke grenade',
  optic: 'Optic',
  mag: 'Extended mag',
  grip: 'Foregrip',
  stock: 'Stock',
  vest: 'Vest',
  helmet: 'Helmet',
  bag: 'Backpack',
  ...Object.fromEntries(weapons.map((g) => ['gun' + g.id, g.name])),
  ...Object.fromEntries(drones.map((d) => ['uav' + d.id, d.name])),
}
export const mods = ['bag', 'vest', 'helmet', 'mag', 'grip', 'stock', 'optic']
export const carry = (p) =>
  Object.entries(p.bag).reduce(
    (s, [key, n]) =>
      s + n * (['light', 'rifle', 'heavy', 'shell'].includes(key) ? 0.08 : key.startsWith('gun') ? 8 : 2),
    0
  )
export const limit = (p) => (p.gear.bag ? 115 : 66)
export const magazine = (g, p) => g.ammo + (p.gear.mag && g.id !== 8 ? Math.ceil(g.ammo * 0.3) : 0)
