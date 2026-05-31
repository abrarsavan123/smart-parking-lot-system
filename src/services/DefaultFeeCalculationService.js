/**
 * DefaultFeeCalculationService
 *
 * Hourly fee calculation with ceiling rounding and a minimum 1-hour charge.
 *
 * Pricing:
 *   MOTORCYCLE : ₹10 / hour
 *   CAR        : ₹20 / hour
 *   BUS        : ₹50 / hour
 *
 * Billing rules:
 *   - Duration measured from entryTime to exitTime in minutes.
 *   - Any partial hour is rounded UP to the next full hour (Math.ceil).
 *   - Minimum billable period: 1 hour.
 *
 * Examples:
 *   CAR parked 1h 5m  → ceil(65/60) = 2 hours → ₹40
 *   MOTO parked 30m   → max(30,60)=60 → ceil(1) = 1 hour → ₹10
 *   BUS parked 3h     → ceil(3) = 3 hours → ₹150
 */
const FeeCalculationService = require('./FeeCalculationService');

const MIN_BILLING_MINUTES = 60;

class DefaultFeeCalculationService extends FeeCalculationService {
  /**
   * @param {Ticket} ticket
   * @param {Date}   exitTime
   * @returns {number} fee in INR
   */
  calculateFee(ticket, exitTime) {
    const exit = exitTime instanceof Date ? exitTime : new Date(exitTime);
    const entry = ticket.entryTime;

    if (exit < entry) {
      throw new Error(
        `Exit time (${exit.toISOString()}) cannot be before entry time (${entry.toISOString()}) for ticket ${ticket.ticketId}`
      );
    }

    // Duration in minutes
    const durationMs = exit.getTime() - entry.getTime();
    const durationMinutes = durationMs / (1000 * 60);

    // Apply minimum 1-hour billing
    const billableMinutes = Math.max(durationMinutes, MIN_BILLING_MINUTES);

    // Ceiling to nearest hour
    const billedHours = Math.ceil(billableMinutes / 60);

    const hourlyRate = ticket.vehicle.vehicleType.hourlyRate;
    return billedHours * hourlyRate;
  }
}

module.exports = DefaultFeeCalculationService;
