/**
 * route89s.js
 * Pure browser ES Module for Three.js Hong Kong KMB 89S 3D bus game.
 * Zero external dependencies.
 * Coordinate system: X = East (meters), Y = Height (meters), Z = South (meters).
 * Origin at Shui Chuen O Bus Terminus (approx lat 22.3736, lng 114.1972).
 */

export const ROUTE_89S_DATA = {
  route: "89S",
  directionTc: "往烏溪沙站",
  origin: { lat: 22.3736, lng: 114.1972 },
  stops: [
    { seq: 1,  nameTc: "水泉澳總站",           nameEn: "Shui Chuen O Bus Terminus",          x: 0,     y: 45, z: 0 },
    { seq: 2,  nameTc: "多石街",               nameEn: "To Shek Street",                     x: 120,   y: 38, z: -180 },
    { seq: 3,  nameTc: "聖羅撒書院",           nameEn: "St. Rose of Lima's College",         x: 280,   y: 22, z: -420 },
    { seq: 4,  nameTc: "圓洲角總站",           nameEn: "Yuen Chau Kok Bus Terminus",         x: 450,   y: 5,  z: -860 },
    { seq: 5,  nameTc: "愉翠苑",               nameEn: "Yu Chui Court",                      x: 680,   y: 6,  z: -780 },
    { seq: 6,  nameTc: "香港恒生大學",         nameEn: "The Hang Seng University of Hong Kong", x: 1100, y: 8, z: -920 },
    { seq: 7,  nameTc: "黃泥頭巴士總站",       nameEn: "Wong Nai Tau Bus Terminus",          x: 2100,  y: 10, z: -980 },
    { seq: 8,  nameTc: "沙田醫院",             nameEn: "Shatin Hospital",                    x: 2550,  y: 8,  z: -1850 },
    { seq: 9,  nameTc: "亞公角",               nameEn: "A Kung Kok",                         x: 2900,  y: 6,  z: -2650 },
    { seq: 10, nameTc: "錦駿苑",               nameEn: "Kam Chun Court",                     x: 3200,  y: 5,  z: -3400 },
    { seq: 11, nameTc: "耀安邨",               nameEn: "Yiu On Estate",                      x: 3400,  y: 5,  z: -4100 },
    { seq: 12, nameTc: "馬鞍山市中心",         nameEn: "Ma On Shan Town Centre",             x: 3550,  y: 5,  z: -5600 },
    { seq: 13, nameTc: "錦英苑",               nameEn: "Kam Ying Court",                     x: 3900,  y: 5,  z: -5900 },
    { seq: 14, nameTc: "耀沙路",               nameEn: "Yiu Sha Road",                       x: 4300,  y: 5,  z: -6050 },
    { seq: 15, nameTc: "烏溪沙站",             nameEn: "Wu Kai Sha Station",                 x: 4750,  y: 5,  z: -6180 }
  ],
  roadPoints: [
    { x: 0, y: 45, z: 0, width: 8, speedLimit: 50 },
    { x: 40, y: 43, z: -60, width: 8, speedLimit: 50 },
    { x: 80, y: 41, z: -120, width: 8, speedLimit: 50 },
    { x: 120, y: 38, z: -180, width: 8, speedLimit: 50 },
    { x: 160, y: 34, z: -240, width: 8, speedLimit: 50 },
    { x: 200, y: 30, z: -300, width: 8, speedLimit: 50 },
    { x: 240, y: 26, z: -360, width: 8, speedLimit: 50 },
    { x: 280, y: 22, z: -420, width: 8, speedLimit: 50 },
    { x: 320, y: 18, z: -500, width: 8, speedLimit: 50 },
    { x: 360, y: 14, z: -580, width: 8, speedLimit: 50 },
    { x: 400, y: 10, z: -680, width: 8, speedLimit: 50 },
    { x: 430, y: 7, z: -760, width: 8, speedLimit: 50 },
    { x: 450, y: 5, z: -860, width: 8, speedLimit: 50 },
    { x: 480, y: 5, z: -840, width: 8, speedLimit: 50 },
    { x: 530, y: 5.5, z: -820, width: 8, speedLimit: 50 },
    { x: 580, y: 5.8, z: -800, width: 8, speedLimit: 50 },
    { x: 630, y: 6, z: -790, width: 8, speedLimit: 50 },
    { x: 680, y: 6, z: -780, width: 8, speedLimit: 50 },
    { x: 760, y: 6.5, z: -810, width: 8, speedLimit: 50 },
    { x: 850, y: 7, z: -850, width: 8, speedLimit: 50 },
    { x: 950, y: 7.5, z: -880, width: 8, speedLimit: 50 },
    { x: 1050, y: 8, z: -900, width: 8, speedLimit: 50 },
    { x: 1100, y: 8, z: -920, width: 8, speedLimit: 50 },
    { x: 1250, y: 8.5, z: -940, width: 8, speedLimit: 50 },
    { x: 1400, y: 9, z: -950, width: 8, speedLimit: 50 },
    { x: 1550, y: 9.5, z: -960, width: 8, speedLimit: 50 },
    { x: 1700, y: 10, z: -965, width: 8, speedLimit: 50 },
    { x: 1850, y: 10, z: -970, width: 8, speedLimit: 50 },
    { x: 2000, y: 10, z: -975, width: 8, speedLimit: 50 },
    { x: 2100, y: 10, z: -980, width: 8, speedLimit: 50 },
    { x: 2200, y: 9.5, z: -1150, width: 8, speedLimit: 50 },
    { x: 2280, y: 9, z: -1320, width: 8, speedLimit: 50 },
    { x: 2350, y: 8.5, z: -1500, width: 8, speedLimit: 50 },
    { x: 2420, y: 8, z: -1680, width: 8, speedLimit: 50 },
    { x: 2550, y: 8, z: -1850, width: 8, speedLimit: 50 },
    { x: 2620, y: 7.5, z: -2050, width: 8, speedLimit: 50 },
    { x: 2700, y: 7, z: -2250, width: 8, speedLimit: 50 },
    { x: 2780, y: 6.5, z: -2450, width: 8, speedLimit: 50 },
    { x: 2900, y: 6, z: -2650, width: 8, speedLimit: 50 },
    { x: 2970, y: 5.5, z: -2850, width: 8, speedLimit: 50 },
    { x: 3050, y: 5.2, z: -3050, width: 8, speedLimit: 50 },
    { x: 3120, y: 5, z: -3250, width: 8, speedLimit: 50 },
    { x: 3200, y: 5, z: -3400, width: 8, speedLimit: 50 },
    { x: 3250, y: 5, z: -3600, width: 8, speedLimit: 50 },
    { x: 3300, y: 5, z: -3800, width: 8, speedLimit: 50 },
    { x: 3350, y: 5, z: -3950, width: 8, speedLimit: 50 },
    { x: 3400, y: 5, z: -4100, width: 8, speedLimit: 50 },
    { x: 3430, y: 5, z: -4350, width: 8, speedLimit: 50 },
    { x: 3460, y: 5, z: -4600, width: 8, speedLimit: 50 },
    { x: 3480, y: 5, z: -4850, width: 8, speedLimit: 50 },
    { x: 3500, y: 5, z: -5100, width: 8, speedLimit: 50 },
    { x: 3520, y: 5, z: -5350, width: 8, speedLimit: 50 },
    { x: 3550, y: 5, z: -5600, width: 8, speedLimit: 50 },
    { x: 3620, y: 5, z: -5680, width: 8, speedLimit: 50 },
    { x: 3700, y: 5, z: -5750, width: 8, speedLimit: 50 },
    { x: 3780, y: 5, z: -5820, width: 8, speedLimit: 50 },
    { x: 3900, y: 5, z: -5900, width: 8, speedLimit: 50 },
    { x: 4000, y: 5, z: -5950, width: 8, speedLimit: 50 },
    { x: 4100, y: 5, z: -6000, width: 8, speedLimit: 50 },
    { x: 4200, y: 5, z: -6030, width: 8, speedLimit: 50 },
    { x: 4300, y: 5, z: -6050, width: 8, speedLimit: 50 },
    { x: 4380, y: 5, z: -6080, width: 8, speedLimit: 50 },
    { x: 4460, y: 5, z: -6110, width: 8, speedLimit: 50 },
    { x: 4540, y: 5, z: -6140, width: 8, speedLimit: 50 },
    { x: 4620, y: 5, z: -6160, width: 8, speedLimit: 50 },
    { x: 4700, y: 5, z: -6170, width: 8, speedLimit: 50 },
    { x: 4750, y: 5, z: -6180, width: 8, speedLimit: 50 }
  ]
};

/**
 * Get next stop information based on current position and stop index.
 * @param {number} x - Current X position (meters East)
 * @param {number} z - Current Z position (meters South)
 * @param {number} currentStopIndex - Current stop index (0-based)
 * @returns {{ nextStopIndex: number, stop: object|null, distM: number, arrived: boolean }}
 */
export function getNextStopInfo(x, z, currentStopIndex) {
  const stops = ROUTE_89S_DATA.stops;
  if (!stops || stops.length === 0) {
    return { nextStopIndex: 0, stop: null, distM: 0, arrived: true };
  }

  const nextIndex = Math.min(Math.max(currentStopIndex, 0), stops.length - 1);
  const stop = stops[nextIndex];

  const dx = stop.x - x;
  const dz = stop.z - z;
  const distM = Math.sqrt(dx * dx + dz * dz);
  const arrived = distM < 18;

  return {
    nextStopIndex: arrived && nextIndex < stops.length - 1 ? nextIndex + 1 : nextIndex,
    stop: stop,
    distM: Math.round(distM * 10) / 10,
    arrived: arrived
  };
}
