/**
 * SpotType enum
 * Maps to the physical size of a parking spot.
 *   SMALL  → Motorcycles
 *   MEDIUM → Cars / SUVs
 *   LARGE  → Buses / Trucks
 */
const SpotType = Object.freeze({
  SMALL: 'SMALL',
  MEDIUM: 'MEDIUM',
  LARGE: 'LARGE',
});

module.exports = SpotType;
