/**
 * FeeCalculationService — abstract base class (interface contract)
 *
 * Decouples fee logic from ParkingService, enabling alternative pricing:
 *   - DefaultFeeCalculationService  (hourly, ceiling-rounded)
 *   - SurgePricingService           (time-of-day multipliers)
 *   - FlatRateService               (fixed daily fee)
 *   - SubscriptionService           (member discount)
 */
class FeeCalculationService {
  /**
   * Calculate the parking fee.
   *
   * @param {Ticket} ticket    - contains vehicle type and entry time
   * @param {Date}   exitTime  - the moment the vehicle exits
   * @returns {number} total fee in INR
   */
  // eslint-disable-next-line no-unused-vars
  calculateFee(ticket, exitTime) {
    throw new Error('calculateFee() must be implemented by subclass');
  }
}

module.exports = FeeCalculationService;
