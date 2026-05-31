/**
 * ParkingLot — the top-level aggregate root.
 *
 * A ParkingLot contains multiple ParkingFloors.
 * Created once at startup; its floor list is immutable thereafter.
 */
class ParkingLot {
  /**
   * @param {string}         lotId
   * @param {string}         name
   * @param {ParkingFloor[]} floors
   */
  constructor(lotId, name, floors) {
    this.lotId = lotId;
    this.name = name;
    this.floors = floors;
    Object.freeze(this.floors); // floor list is fixed after creation
  }

  /**
   * Total available spots of a given type across all floors.
   * @param {string} spotType
   * @returns {Promise<number>}
   */
  async getTotalAvailable(spotType) {
    const counts = await Promise.all(
      this.floors.map((f) => f.getAvailableCount(spotType))
    );
    return counts.reduce((sum, c) => sum + c, 0);
  }

  /**
   * Total capacity (occupied + available) for a given spot type.
   * @param {string} spotType
   * @returns {number}
   */
  getTotalCapacity(spotType) {
    return this.floors.reduce(
      (sum, f) => sum + f.spots.filter((s) => s.spotType === spotType).length,
      0
    );
  }

  toString() {
    return `ParkingLot[id=${this.lotId}, name=${this.name}, floors=${this.floors.length}]`;
  }
}

module.exports = ParkingLot;
