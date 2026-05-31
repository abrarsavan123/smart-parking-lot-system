/**
 * ParkingFullError
 * Thrown when no suitable parking spot is available for the incoming vehicle.
 */
class ParkingFullError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ParkingFullError';
  }
}

module.exports = ParkingFullError;
