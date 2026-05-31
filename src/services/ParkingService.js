/**
 * ParkingService — core orchestrator for all parking lot operations.
 *
 * Responsibilities:
 *   1. checkIn(vehicle, entryTime)          → allocate spot, issue ticket
 *   2. checkOut(ticketId, exitTime)         → release spot, calculate fee, generate payment
 *   3. getAvailableSpots(spotType)          → real-time availability query
 *   4. printAvailabilitySummary()           → console display board
 *
 * Concurrency model:
 *   - Spot allocation/release atomicity is delegated to the injected
 *     SpotAllocationStrategy (which holds per-floor AsyncMutex locks).
 *   - The active ticket registry uses a plain Map — safe because all
 *     checkIn/checkOut operations await the floor mutex before the Map
 *     is modified, so there are no lost-update races in practice.
 *   - Different vehicles on different floors proceed concurrently.
 */
const Ticket = require('../models/Ticket');
const Payment = require('../models/Payment');
const SpotType = require('../enums/SpotType');
const InvalidTicketError = require('../errors/InvalidTicketError');

class ParkingService {
  /**
   * @param {ParkingLot}              parkingLot
   * @param {SpotAllocationStrategy}  allocationStrategy
   * @param {FeeCalculationService}   feeCalculationService
   */
  constructor(parkingLot, allocationStrategy, feeCalculationService) {
    this.parkingLot = parkingLot;
    this._allocationStrategy = allocationStrategy;
    this._feeCalculationService = feeCalculationService;

    /** @type {Map<string, Ticket>} ticketId → active Ticket */
    this._activeTickets = new Map();
  }

  // ── Check-In ───────────────────────────────────────────────────────────────

  /**
   * Process vehicle entry:
   *   - Allocates a spot via the strategy (async, mutex-protected).
   *   - Creates and stores a Ticket.
   *   - Returns the ticket (e.g., to print at the gate).
   *
   * @param {Vehicle} vehicle
   * @param {Date}    [entryTime=new Date()]
   * @returns {Promise<Ticket>}
   * @throws {ParkingFullError} if no spot is available
   */
  async checkIn(vehicle, entryTime = new Date()) {
    const spot = await this._allocationStrategy.allocate(this.parkingLot, vehicle);
    const ticket = new Ticket(vehicle, spot, entryTime);
    this._activeTickets.set(ticket.ticketId, ticket);

    console.log(
      `[CHECK-IN]  ${vehicle.licensePlate.padEnd(14)} → Spot ${spot.spotId.padEnd(8)} (Floor ${spot.floorNumber}) | Ticket: ${ticket.ticketId}`
    );

    return ticket;
  }

  // ── Check-Out ──────────────────────────────────────────────────────────────

  /**
   * Process vehicle exit:
   *   - Validates the ticket.
   *   - Releases the parking spot (under the floor's mutex).
   *   - Calculates the fee.
   *   - Removes the ticket from the active registry.
   *   - Returns a completed Payment.
   *
   * @param {string} ticketId
   * @param {Date}   [exitTime=new Date()]
   * @returns {Promise<Payment>}
   * @throws {InvalidTicketError} if ticketId not found or already processed
   */
  async checkOut(ticketId, exitTime = new Date()) {
    const ticket = this._activeTickets.get(ticketId);
    if (!ticket) {
      throw new InvalidTicketError(
        `No active parking session found for ticket ID: ${ticketId}`
      );
    }

    // Remove from registry first — prevents duplicate check-out races
    this._activeTickets.delete(ticketId);

    // Release spot under the floor's mutex
    const floor = this._getFloorForSpot(ticket.parkingSpot);
    const release = await floor.mutex.acquire();
    try {
      ticket.parkingSpot.vacate();
    } finally {
      release();
    }

    const fee = this._feeCalculationService.calculateFee(ticket, exitTime);
    const payment = new Payment(ticket, exitTime, fee);

    const durationStr = this._formatDuration(ticket.entryTime, exitTime);
    console.log(
      `[CHECK-OUT] ${ticket.vehicle.licensePlate.padEnd(14)} | Ticket: ${ticketId} | Duration: ${durationStr.padEnd(10)} | Fee: ₹${fee.toFixed(2)}`
    );

    return payment;
  }

  // ── Availability ───────────────────────────────────────────────────────────

  /**
   * Returns the current number of available spots for a given SpotType.
   * @param {string} spotType
   * @returns {Promise<number>}
   */
  async getAvailableSpots(spotType) {
    return this.parkingLot.getTotalAvailable(spotType);
  }

  /**
   * Prints a real-time availability summary table to stdout.
   */
  async printAvailabilitySummary() {
    console.log('\n┌────────────────────────────────────────────┐');
    console.log(`│  ${this.parkingLot.name} — Availability          │`);
    console.log('├────────────────────────────────────────────┤');
    for (const spotType of Object.values(SpotType)) {
      const available = await this.parkingLot.getTotalAvailable(spotType);
      const capacity = this.parkingLot.getTotalCapacity(spotType);
      console.log(`│  ${spotType.padEnd(8)} : ${String(available).padStart(3)} / ${String(capacity).padStart(3)} available          │`);
    }
    console.log('└────────────────────────────────────────────┘\n');
  }

  // ── Internal Helpers ───────────────────────────────────────────────────────

  /**
   * Finds the ParkingFloor that owns the given spot.
   * @param {ParkingSpot} spot
   * @returns {ParkingFloor}
   */
  _getFloorForSpot(spot) {
    const floor = this.parkingLot.floors.find((f) => f.floorNumber === spot.floorNumber);
    if (!floor) {
      throw new Error(`Floor not found for spot: ${spot.spotId}`);
    }
    return floor;
  }

  /**
   * Format duration between two Dates as "Xh YYm".
   * @param {Date} entry
   * @param {Date} exit
   * @returns {string}
   */
  _formatDuration(entry, exit) {
    const minutes = Math.round((exit.getTime() - entry.getTime()) / (1000 * 60));
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return `${h}h ${String(m).padStart(2, '0')}m`;
  }
}

module.exports = ParkingService;
