/**
 * SpotAllocationStrategy — abstract base class (interface contract)
 *
 * Implementing this class decouples spot allocation logic from ParkingService,
 * allowing strategies to be swapped at runtime:
 *   - NearestSpotAllocationStrategy  (default — ground floor first)
 *   - LoadBalancedStrategy           (spread vehicles across floors)
 *   - EVChargingPriorityStrategy     (prefer EV-charging spots)
 *
 * All implementations must be async — they acquire per-floor mutex locks.
 */
class SpotAllocationStrategy {
  /**
   * Find and atomically reserve an available spot for the given vehicle.
   *
   * @param {ParkingLot} lot      - the lot to search
   * @param {Vehicle}    vehicle  - the entering vehicle
   * @returns {Promise<ParkingSpot>} the reserved spot (never null)
   * @throws {ParkingFullError} if no suitable spot is available
   */
  // eslint-disable-next-line no-unused-vars
  async allocate(lot, vehicle) {
    throw new Error('allocate() must be implemented by subclass');
  }
}

module.exports = SpotAllocationStrategy;
