'use strict';

/**
 * Concurrency Tests
 *
 * JavaScript is single-threaded, but async operations (I/O, simulated DB writes)
 * can interleave. These tests verify that when many concurrent checkIn/checkOut
 * Promises are fired simultaneously via Promise.all or Promise.allSettled:
 *
 *   1. No two vehicles receive the same spot (no double-assignment).
 *   2. The number of successfully parked vehicles never exceeds capacity.
 *   3. Availability counts remain consistent after concurrent check-in + check-out.
 *   4. Surplus vehicles (more than available spots) receive ParkingFullError.
 */

const ParkingLot    = require('../src/models/ParkingLot');
const ParkingFloor  = require('../src/models/ParkingFloor');
const ParkingSpot   = require('../src/models/ParkingSpot');
const Vehicle       = require('../src/models/Vehicle');
const VehicleType   = require('../src/enums/VehicleType');
const SpotType      = require('../src/enums/SpotType');
const ParkingService = require('../src/services/ParkingService');
const NearestSpotAllocationStrategy = require('../src/strategies/NearestSpotAllocationStrategy');
const DefaultFeeCalculationService  = require('../src/services/DefaultFeeCalculationService');
const ParkingFullError = require('../src/errors/ParkingFullError');

// ── Helpers ───────────────────────────────────────────────────────────────────

const TOTAL_SMALL = 10; // 5 per floor × 2 floors

function buildConcurrencyLot() {
  const floors = [];
  for (let f = 1; f <= 2; f++) {
    const spots = [];
    for (let i = 0; i < 5; i++) spots.push(new ParkingSpot(`F${f}-S${i}`, f, SpotType.SMALL));
    for (let i = 0; i < 5; i++) spots.push(new ParkingSpot(`F${f}-M${i}`, f, SpotType.MEDIUM));
    for (let i = 0; i < 2; i++) spots.push(new ParkingSpot(`F${f}-L${i}`, f, SpotType.LARGE));
    floors.push(new ParkingFloor(f, spots));
  }
  return new ParkingLot('CONC-LOT', 'Concurrency Lot', floors);
}

function buildService() {
  return new ParkingService(
    buildConcurrencyLot(),
    new NearestSpotAllocationStrategy(),
    new DefaultFeeCalculationService()
  );
}

const BASE = new Date('2024-06-01T10:00:00');
function at(plusMinutes) {
  return new Date(BASE.getTime() + plusMinutes * 60 * 1000);
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('Concurrency — No Double Assignment', () => {
  test(
    '20 concurrent checkIn calls: no two vehicles share a spot',
    async () => {
      const service = buildService();
      const THREAD_COUNT = 20;

      // Fire all 20 check-ins simultaneously
      const results = await Promise.allSettled(
        Array.from({ length: THREAD_COUNT }, (_, i) =>
          service.checkIn(
            new Vehicle(`CONC-${String(i).padStart(3, '0')}`, VehicleType.MOTORCYCLE),
            at(i)
          )
        )
      );

      const fulfilled = results.filter((r) => r.status === 'fulfilled');
      const rejected  = results.filter((r) => r.status === 'rejected');

      // Every rejection must be a ParkingFullError (not a bug)
      for (const r of rejected) {
        expect(r.reason).toBeInstanceOf(ParkingFullError);
      }

      // Collect assigned spot IDs
      const spotIds = fulfilled.map((r) => r.value.parkingSpot.spotId);

      // All spot IDs must be unique — no double-assignment
      const uniqueSpotIds = new Set(spotIds);
      expect(uniqueSpotIds.size).toBe(spotIds.length);

      // Number of successful check-ins cannot exceed total small spots
      expect(fulfilled.length).toBeLessThanOrEqual(TOTAL_SMALL);

      console.log(
        `    ✓ ${fulfilled.length}/${THREAD_COUNT} parked | ${rejected.length} correctly rejected`
      );
    },
    10000 // 10s timeout
  );
});

describe('Concurrency — Consistent Availability', () => {
  test(
    'Concurrent check-in then check-out: availability returns to baseline',
    async () => {
      const service = buildService();

      const beforeCount = await service.getAvailableSpots(SpotType.SMALL);
      expect(beforeCount).toBe(TOTAL_SMALL);

      // Park TOTAL_SMALL motorcycles concurrently
      const tickets = await Promise.all(
        Array.from({ length: TOTAL_SMALL }, (_, i) =>
          service.checkIn(
            new Vehicle(`AVAIL-${String(i).padStart(3, '0')}`, VehicleType.MOTORCYCLE),
            at(i)
          )
        )
      );

      const afterCheckIn = await service.getAvailableSpots(SpotType.SMALL);
      expect(afterCheckIn).toBe(0);

      // Check out all concurrently
      await Promise.all(
        tickets.map((t, i) => service.checkOut(t.ticketId, at(60 + i)))
      );

      const afterCheckOut = await service.getAvailableSpots(SpotType.SMALL);
      expect(afterCheckOut).toBe(TOTAL_SMALL);
    },
    10000
  );
});

describe('Concurrency — Surplus Vehicles', () => {
  test(
    'More requests than spots: exactly TOTAL_SMALL succeed, rest throw ParkingFullError',
    async () => {
      const service = buildService();
      const OVER_CAPACITY = TOTAL_SMALL + 5; // 15 attempts for 10 spots

      const results = await Promise.allSettled(
        Array.from({ length: OVER_CAPACITY }, (_, i) =>
          service.checkIn(
            new Vehicle(`OVER-${String(i).padStart(3, '0')}`, VehicleType.MOTORCYCLE),
            at(i)
          )
        )
      );

      const succeeded = results.filter((r) => r.status === 'fulfilled').length;
      const failed    = results.filter((r) => r.status === 'rejected').length;

      expect(succeeded).toBe(TOTAL_SMALL);
      expect(failed).toBe(OVER_CAPACITY - TOTAL_SMALL);

      // All failures must be ParkingFullError
      results
        .filter((r) => r.status === 'rejected')
        .forEach((r) => expect(r.reason).toBeInstanceOf(ParkingFullError));
    },
    10000
  );
});
