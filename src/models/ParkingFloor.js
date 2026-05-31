/**
 * ParkingFloor
 *
 * Represents one floor in the parking lot.
 *
 * Concurrency:
 *   Each floor owns an AsyncMutex. All spot allocation and release
 *   operations MUST be performed while holding this mutex. This gives
 *   finer-grained locking than a single lot-level lock — vehicles on
 *   different floors can be processed concurrently.
 */
const AsyncMutex = require('../utils/AsyncMutex');

class ParkingFloor {
  /**
   * @param {number}        floorNumber
   * @param {ParkingSpot[]} spots
   */
  constructor(floorNumber, spots) {
    this.floorNumber = floorNumber;
    this.spots = spots;
    this._mutex = new AsyncMutex();
  }

  /**
   * Find the first unoccupied spot of the given type.
   * MUST be called while holding this floor's mutex.
   *
   * @param {string} spotType - one of SpotType values
   * @returns {ParkingSpot|null}
   */
  findAvailableSpot(spotType) {
    return this.spots.find((s) => s.spotType === spotType && !s.isOccupied) || null;
  }

  /**
   * Returns the count of available spots by type.
   * Acquires the mutex internally for a consistent snapshot read.
   *
   * @param {string} spotType
   * @returns {Promise<number>}
   */
  async getAvailableCount(spotType) {
    const release = await this._mutex.acquire();
    try {
      return this.spots.filter((s) => s.spotType === spotType && !s.isOccupied).length;
    } finally {
      release();
    }
  }

  /**
   * Expose the mutex so ParkingService / strategies can acquire it.
   * @returns {AsyncMutex}
   */
  get mutex() {
    return this._mutex;
  }

  toString() {
    return `ParkingFloor[floor=${this.floorNumber}, totalSpots=${this.spots.length}]`;
  }
}

module.exports = ParkingFloor;
