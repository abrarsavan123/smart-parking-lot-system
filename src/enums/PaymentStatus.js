/**
 * PaymentStatus enum
 * Tracks the lifecycle of a parking fee transaction.
 */
const PaymentStatus = Object.freeze({
  PENDING: 'PENDING',       // Ticket issued, vehicle still parked
  COMPLETED: 'COMPLETED',   // Vehicle has exited and fee is settled
});

module.exports = PaymentStatus;
