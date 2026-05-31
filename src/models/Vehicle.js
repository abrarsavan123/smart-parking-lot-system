/**
 * Vehicle
 *
 * Represents a vehicle entering the parking lot.
 * Immutable after construction — a vehicle's plate and type don't change.
 */
const VehicleType = require('../enums/VehicleType');

class Vehicle {
  /**
   * @param {string} licensePlate - e.g. "MH01AB1234"
   * @param {Object} vehicleType  - one of VehicleType values
   */
  constructor(licensePlate, vehicleType) {
    if (!licensePlate || typeof licensePlate !== 'string' || licensePlate.trim() === '') {
      throw new Error('License plate cannot be null or blank.');
    }
    if (!vehicleType || !vehicleType.name) {
      throw new Error('Invalid vehicle type.');
    }

    this.licensePlate = licensePlate.toUpperCase().trim();
    this.vehicleType = vehicleType;

    // Make immutable
    Object.freeze(this);
  }

  toString() {
    return `Vehicle[plate=${this.licensePlate}, type=${this.vehicleType.name}]`;
  }
}

module.exports = Vehicle;
