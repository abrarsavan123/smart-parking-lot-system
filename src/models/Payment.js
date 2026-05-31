/**
 * Payment
 *
 * Generated when a vehicle exits the parking lot.
 * Links a Ticket to its calculated fee and the exit timestamp.
 */
const PaymentStatus = require('../enums/PaymentStatus');
const { randomUUID } = require('crypto');

class Payment {
  /**
   * @param {Ticket} ticket
   * @param {Date}   exitTime
   * @param {number} amount    - fee in INR
   * @param {string} [paymentId]
   */
  constructor(ticket, exitTime, amount, paymentId) {
    this.paymentId = paymentId || randomUUID().substring(0, 8).toUpperCase();
    this.ticket = ticket;
    this.exitTime = exitTime instanceof Date ? exitTime : new Date(exitTime);
    this.amount = amount;
    this.status = PaymentStatus.COMPLETED;
  }

  toString() {
    return `Payment[id=${this.paymentId}, ticket=${this.ticket.ticketId}, exit=${this.exitTime.toISOString()}, amount=₹${this.amount.toFixed(2)}, status=${this.status}]`;
  }
}

module.exports = Payment;
