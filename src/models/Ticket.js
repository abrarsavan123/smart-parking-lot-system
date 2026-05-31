/**
 * Ticket
 *
 * Issued when a vehicle enters the parking lot.
 * Records the vehicle, the assigned spot, and the entry time.
 * Immutable after creation.
 */
const { randomUUID } = require('crypto');

class Ticket {
  /**
   * @param {Vehicle}     vehicle
   * @param {ParkingSpot} parkingSpot
   * @param {Date}        entryTime
   * @param {string}      [ticketId]  - optional, auto-generated if omitted
   */
  constructor(vehicle, parkingSpot, entryTime, ticketId) {
    this.ticketId = ticketId || randomUUID().substring(0, 8).toUpperCase();
    this.vehicle = vehicle;
    this.parkingSpot = parkingSpot;
    this.entryTime = entryTime instanceof Date ? entryTime : new Date(entryTime);

    Object.freeze(this);
  }

  toString() {
    return `Ticket[id=${this.ticketId}, plate=${this.vehicle.licensePlate}, spot=${this.parkingSpot.spotId}, entry=${this.entryTime.toISOString()}]`;
  }
}

module.exports = Ticket;
