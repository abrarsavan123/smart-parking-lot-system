'use strict';

/**
 * FeeCalculationService Unit Tests
 *
 * Covers:
 *   - Minimum 1-hour billing for short stays (< 1 hour)
 *   - Exact hour billing (no ceil needed)
 *   - Partial hour ceiling rounding
 *   - All three vehicle types
 *   - 0-minute stay → billed 1 hour
 *   - Exit before entry → throws Error
 */

const Ticket     = require('../src/models/Ticket');
const Vehicle    = require('../src/models/Vehicle');
const ParkingSpot = require('../src/models/ParkingSpot');
const VehicleType = require('../src/enums/VehicleType');
const SpotType    = require('../src/enums/SpotType');
const DefaultFeeCalculationService = require('../src/services/DefaultFeeCalculationService');

// ── Helpers ───────────────────────────────────────────────────────────────────

const feeService = new DefaultFeeCalculationService();
const DUMMY_SPOT = new ParkingSpot('F1-M001', 1, SpotType.MEDIUM);
const ENTRY = new Date('2024-06-01T09:00:00');

function makeTicket(vehicleType, entryTime = ENTRY) {
  const v = new Vehicle(`TEST-${vehicleType.name}`, vehicleType);
  return new Ticket(v, DUMMY_SPOT, entryTime, 'TKT-TEST');
}

function at(base, plusMinutes) {
  return new Date(base.getTime() + plusMinutes * 60 * 1000);
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('DefaultFeeCalculationService — MOTORCYCLE (₹10/hr)', () => {
  test('30 min stay → billed 1 hour minimum → ₹10', () => {
    expect(feeService.calculateFee(makeTicket(VehicleType.MOTORCYCLE), at(ENTRY, 30))).toBe(10);
  });

  test('exactly 60 min → 1 hour → ₹10', () => {
    expect(feeService.calculateFee(makeTicket(VehicleType.MOTORCYCLE), at(ENTRY, 60))).toBe(10);
  });

  test('61 min → ceiling to 2 hours → ₹20', () => {
    expect(feeService.calculateFee(makeTicket(VehicleType.MOTORCYCLE), at(ENTRY, 61))).toBe(20);
  });

  test('5h 45m → ceiling to 6 hours → ₹60', () => {
    expect(feeService.calculateFee(makeTicket(VehicleType.MOTORCYCLE), at(ENTRY, 345))).toBe(60);
  });
});

describe('DefaultFeeCalculationService — CAR (₹20/hr)', () => {
  test('0 min stay (entry === exit) → 1 hour minimum → ₹20', () => {
    expect(feeService.calculateFee(makeTicket(VehicleType.CAR), ENTRY)).toBe(20);
  });

  test('exactly 2 hours → ₹40', () => {
    expect(feeService.calculateFee(makeTicket(VehicleType.CAR), at(ENTRY, 120))).toBe(40);
  });

  test('2h 5m → ceiling to 3 hours → ₹60', () => {
    expect(feeService.calculateFee(makeTicket(VehicleType.CAR), at(ENTRY, 125))).toBe(60);
  });

  test('exactly 5 hours → ₹100', () => {
    expect(feeService.calculateFee(makeTicket(VehicleType.CAR), at(ENTRY, 300))).toBe(100);
  });
});

describe('DefaultFeeCalculationService — BUS (₹50/hr)', () => {
  test('45 min stay → 1 hour minimum → ₹50', () => {
    expect(feeService.calculateFee(makeTicket(VehicleType.BUS), at(ENTRY, 45))).toBe(50);
  });

  test('exactly 3 hours → ₹150', () => {
    expect(feeService.calculateFee(makeTicket(VehicleType.BUS), at(ENTRY, 180))).toBe(150);
  });

  test('3h 59m → ceiling to 4 hours → ₹200', () => {
    expect(feeService.calculateFee(makeTicket(VehicleType.BUS), at(ENTRY, 239))).toBe(200);
  });
});

describe('DefaultFeeCalculationService — Edge Cases', () => {
  test('Exit before entry throws Error', () => {
    const ticket = makeTicket(VehicleType.CAR);
    expect(() =>
      feeService.calculateFee(ticket, at(ENTRY, -30))
    ).toThrow('cannot be before entry time');
  });
});

describe('DefaultFeeCalculationService — Parameterized', () => {
  const cases = [
    ['MOTORCYCLE', 30,  10],
    ['MOTORCYCLE', 60,  10],
    ['MOTORCYCLE', 61,  20],
    ['CAR',        90,  40],
    ['CAR',       120,  40],
    ['CAR',       121,  60],
    ['BUS',       180, 150],
    ['BUS',       181, 200],
  ];

  test.each(cases)(
    '%s parked %d min → ₹%d',
    (typeName, minutes, expectedFee) => {
      const type = VehicleType[typeName];
      const ticket = makeTicket(type);
      expect(feeService.calculateFee(ticket, at(ENTRY, minutes))).toBe(expectedFee);
    }
  );
});
