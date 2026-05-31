/**
 * NearestSpotAllocationStrategy
 *
 * Allocates the nearest available spot by scanning floors in ascending order
 * (ground floor first) and spots in insertion order within each floor.
 *
 * Algorithm:
 *   1. Determine required SpotType from vehicle.vehicleType.requiredSpotType
 *   2. For each floor (floor 1, 2, 3 ...):
 *      a. Acquire the floor's AsyncMutex (prevents double-assignment)
 *      b. Find the first unoccupied spot matching the required type
 *      c. If found → mark it occupied and return it (lock released in finally)
 *      d. If not found → release lock and move to next floor
 *   3. If no floor has a free spot → throw ParkingFullError
 *
 * Time complexity: O(F × S) worst case
 *   F = number of floors, S = spots per floor
 *
 * Concurrency guarantee:
 *   The mutex ensures that between findAvailableSpot() and spot.park(),
 *   no other async caller can grab the same spot on the same floor.
 */
const SpotAllocationStrategy = require('./SpotAllocationStrategy');
const ParkingFullError = require('../errors/ParkingFullError');

class NearestSpotAllocationStrategy extends SpotAllocationStrategy {
  async allocate(lot, vehicle) {
    const requiredType = vehicle.vehicleType.requiredSpotType;

    for (const floor of lot.floors) {
      const release = await floor.mutex.acquire();
      try {
        const spot = floor.findAvailableSpot(requiredType);
        if (spot) {
          spot.park(vehicle);
          return spot;
        }
      } finally {
        release();
      }
    }

    throw new ParkingFullError(
      `No available ${requiredType} spot for vehicle ${vehicle.licensePlate}. Lot is full.`
    );
  }
}

module.exports = NearestSpotAllocationStrategy;
