'use strict';

/**
 * ParkingService Integration Tests
 *
 * Covers:
 *   - Check-in for each vehicle type → correct spot type assigned
 *   - Two vehicles get different spots
 *   - ParkingFullError when lot is full for that type
 *   - Check-out vacates spot, returns correct payment
 *   - Spot becomes available after check-out
 *   - InvalidTicketError for unknown ticket
 *   - InvalidTicketError on duplicate check-out
 *   - Availability count increments/decrements correctly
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
const ParkingFullError   = require('../src/errors/ParkingFullError');
const InvalidTicketError = require('../src/errors/InvalidTicketError');

// ── Helpers ───────────────────────────────────────────────────────────────────

function buildLot(numFloors, small, medium, large) {
  const floors = [];
  for (let f = 1; f <= numFloors; f++) {
    const spots = [];
    for (let i = 0; i < small;  i++) spots.push(new ParkingSpot(`F${f}-S${i}`, f, SpotType.SMALL));
    for (let i = 0; i < medium; i++) spots.push(new ParkingSpot(`F${f}-M${i}`, f, SpotType.MEDIUM));
    for (let i = 0; i < large;  i++) spots.push(new ParkingSpot(`F${f}-L${i}`, f, SpotType.LARGE));
    floors.push(new ParkingFloor(f, spots));
  }
  return new ParkingLot('TEST', 'Test Lot', floors);
}

function buildService(numFloors = 1, small = 2, medium = 2, large = 1) {
  return new ParkingService(
    buildLot(numFloors, small, medium, large),
    new NearestSpotAllocationStrategy(),
    new DefaultFeeCalculationService()
  );
}

function at(base, plusMinutes) {
  return new Date(base.getTime() + plusMinutes * 60 * 1000);
}

const BASE = new Date('2024-06-01T09:00:00');

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('ParkingService — Check-In', () => {
  let service;
  beforeEach(() => { service = buildService(); });

  test('MOTORCYCLE gets a SMALL spot', async () => {
    const moto = new Vehicle('MH01AA0001', VehicleType.MOTORCYCLE);
    const ticket = await service.checkIn(moto, BASE);
    expect(ticket).toBeDefined();
    expect(ticket.parkingSpot.spotType).toBe(SpotType.SMALL);
    expect(ticket.parkingSpot.isOccupied).toBe(true);
    expect(ticket.vehicle.licensePlate).toBe('MH01AA0001');
  });

  test('CAR gets a MEDIUM spot', async () => {
    const car = new Vehicle('MH01BB0001', VehicleType.CAR);
    const ticket = await service.checkIn(car, BASE);
    expect(ticket.parkingSpot.spotType).toBe(SpotType.MEDIUM);
    expect(ticket.parkingSpot.isOccupied).toBe(true);
  });

  test('BUS gets a LARGE spot', async () => {
    const bus = new Vehicle('MH01CC0001', VehicleType.BUS);
    const ticket = await service.checkIn(bus, BASE);
    expect(ticket.parkingSpot.spotType).toBe(SpotType.LARGE);
    expect(ticket.parkingSpot.isOccupied).toBe(true);
  });

  test('Two motorcycles get different spots', async () => {
    const t1 = await service.checkIn(new Vehicle('MH01DD0001', VehicleType.MOTORCYCLE), BASE);
    const t2 = await service.checkIn(new Vehicle('MH01DD0002', VehicleType.MOTORCYCLE), at(BASE, 5));
    expect(t1.parkingSpot.spotId).not.toBe(t2.parkingSpot.spotId);
  });

  test('ParkingFullError when no SMALL spots remain', async () => {
    // Fill all 2 small spots
    await service.checkIn(new Vehicle('MH01EE0001', VehicleType.MOTORCYCLE), BASE);
    await service.checkIn(new Vehicle('MH01EE0002', VehicleType.MOTORCYCLE), at(BASE, 1));

    await expect(
      service.checkIn(new Vehicle('MH01EE0003', VehicleType.MOTORCYCLE), at(BASE, 2))
    ).rejects.toThrow(ParkingFullError);
  });

  test('Tickets have unique IDs', async () => {
    const t1 = await service.checkIn(new Vehicle('MH01FF0001', VehicleType.CAR), BASE);
    const t2 = await service.checkIn(new Vehicle('MH01FF0002', VehicleType.CAR), at(BASE, 1));
    expect(t1.ticketId).not.toBe(t2.ticketId);
  });
});

describe('ParkingService — Check-Out', () => {
  let service;
  beforeEach(() => { service = buildService(); });

  test('Check-out vacates spot and returns payment with correct fee', async () => {
    const car = new Vehicle('MH01GG0001', VehicleType.CAR);
    const ticket = await service.checkIn(car, BASE);

    expect(ticket.parkingSpot.isOccupied).toBe(true);

    const payment = await service.checkOut(ticket.ticketId, at(BASE, 120)); // 2 hours
    expect(payment).toBeDefined();
    expect(payment.amount).toBeCloseTo(40.0); // 2h × ₹20
    expect(ticket.parkingSpot.isOccupied).toBe(false);
  });

  test('Spot becomes available for a new vehicle after check-out', async () => {
    // Fill all 2 medium spots
    const t1 = await service.checkIn(new Vehicle('MH01HH0001', VehicleType.CAR), BASE);
    await service.checkIn(new Vehicle('MH01HH0002', VehicleType.CAR), at(BASE, 1));

    // 3rd car should fail
    await expect(
      service.checkIn(new Vehicle('MH01HH0003', VehicleType.CAR), at(BASE, 2))
    ).rejects.toThrow(ParkingFullError);

    // Check out first car
    await service.checkOut(t1.ticketId, at(BASE, 60));

    // Now 3rd car should succeed
    await expect(
      service.checkIn(new Vehicle('MH01HH0003', VehicleType.CAR), at(BASE, 61))
    ).resolves.toBeDefined();
  });

  test('InvalidTicketError for unknown ticket ID', async () => {
    await expect(
      service.checkOut('FAKE-TICKET', at(BASE, 60))
    ).rejects.toThrow(InvalidTicketError);
  });

  test('InvalidTicketError on duplicate check-out', async () => {
    const car = new Vehicle('MH01II0001', VehicleType.CAR);
    const ticket = await service.checkIn(car, BASE);
    await service.checkOut(ticket.ticketId, at(BASE, 60));

    await expect(
      service.checkOut(ticket.ticketId, at(BASE, 120))
    ).rejects.toThrow(InvalidTicketError);
  });
});

describe('ParkingService — Availability', () => {
  let service;
  beforeEach(() => { service = buildService(); });

  test('Available count decrements on check-in and increments on check-out', async () => {
    const before = await service.getAvailableSpots(SpotType.MEDIUM);

    const car = new Vehicle('MH01JJ0001', VehicleType.CAR);
    const ticket = await service.checkIn(car, BASE);

    expect(await service.getAvailableSpots(SpotType.MEDIUM)).toBe(before - 1);

    await service.checkOut(ticket.ticketId, at(BASE, 60));

    expect(await service.getAvailableSpots(SpotType.MEDIUM)).toBe(before);
  });
});
