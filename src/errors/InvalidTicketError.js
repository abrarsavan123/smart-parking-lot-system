/**
 * InvalidTicketError
 * Thrown when an operation is requested on a ticket ID that does not exist
 * or has already been processed (e.g., duplicate exit scan).
 */
class InvalidTicketError extends Error {
  constructor(message) {
    super(message);
    this.name = 'InvalidTicketError';
  }
}

module.exports = InvalidTicketError;
