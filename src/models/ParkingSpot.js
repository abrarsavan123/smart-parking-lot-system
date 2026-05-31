/**
 * ParkingSpot
 *
 * Represents a single physical parking spot in the lot.
 *
 * Thread-safety note:
 *   Mutable state (isOccupied, parkedVehicle) is only mutated from within
 *   ParkingFloor while holding the floor's AsyncMutex. Never mutate directly.
 */
class ParkingSpot {
  /**
   * @param {string} spotId      - e.g. "F1-S001"
   * @param {number} floorNumber - 1-indexed floor number
   * @param {string} spotType    - one of SpotType values
   */
  constructor(spotId, floorNumber, spotType) {
    this.spotId = spotId;
    this.floorNumber = floorNumber;
    this.spotType = spotType;

    // Mutable state — only touched under ParkingFloor's mutex
    this.isOccupied = false;
    this.parkedVehicle = null;
  }

  /**
   * Mark spot as occupied by the given vehicle.
   * MUST be called while holding the floor's AsyncMutex.
   * @param {Vehicle} vehicle
   */
  park(vehicle) {
    if (this.isOccupied) {
      throw new Error(`Spot ${this.spotId} is already occupied.`);
    }
    this.parkedVehicle = vehicle;
    this.isOccupied = true;
  }

  /**
   * Mark spot as vacant.
   * MUST be called while holding the floor's AsyncMutex.
   */
  vacate() {
    if (!this.isOccupied) {
      throw new Error(`Spot ${this.spotId} is already vacant.`);
    }
    this.parkedVehicle = null;
    this.isOccupied = false;
  }

  toString() {
    return `ParkingSpot[id=${this.spotId}, floor=${this.floorNumber}, type=${this.spotType}, occupied=${this.isOccupied}]`;
  }
}

module.exports = ParkingSpot;
