/**
 * Smart Parking Lot System — Demo Driver
 *
 * Simulates a full day of vehicle check-ins and check-outs,
 * demonstrating spot allocation, real-time availability, and fee calculation.
 *
 * Run with: node src/index.js
 */

const ParkingLot    = require('./models/ParkingLot');
const ParkingFloor  = require('./models/ParkingFloor');
const ParkingSpot   = require('./models/ParkingSpot');
const Vehicle       = require('./models/Vehicle');
const VehicleType   = require('./enums/VehicleType');
const SpotType      = require('./enums/SpotType');

const NearestSpotAllocationStrategy = require('./strategies/NearestSpotAllocationStrategy');
const DefaultFeeCalculationService  = require('./services/DefaultFeeCalculationService');
const ParkingService                = require('./services/ParkingService');

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Build a parking lot.
 * @param {number} numFloors
 * @param {number} smallPerFloor
 * @param {number} mediumPerFloor
 * @param {number} largePerFloor
 */
function buildLot(numFloors, smallPerFloor, mediumPerFloor, largePerFloor) {
  const floors = [];
  for (let f = 1; f <= numFloors; f++) {
    const spots = [];
    for (let i = 0; i < smallPerFloor;  i++) spots.push(new ParkingSpot(`F${f}-S${String(i + 1).padStart(3, '0')}`, f, SpotType.SMALL));
    for (let i = 0; i < mediumPerFloor; i++) spots.push(new ParkingSpot(`F${f}-M${String(i + 1).padStart(3, '0')}`, f, SpotType.MEDIUM));
    for (let i = 0; i < largePerFloor;  i++) spots.push(new ParkingSpot(`F${f}-L${String(i + 1).padStart(3, '0')}`, f, SpotType.LARGE));
    floors.push(new ParkingFloor(f, spots));
  }
  return new ParkingLot('LOT-001', 'Airtribe Urban Parking', floors);
}

/** Returns a Date offset from a base date by minutes. */
function minutesAfter(base, minutes) {
  return new Date(base.getTime() + minutes * 60 * 1000);
}

// ── Main Demo ──────────────────────────────────────────────────────────────────

async function main() {
  console.log('════════════════════════════════════════════════════');
  console.log('       Smart Parking Lot System — Demo              ');
  console.log('════════════════════════════════════════════════════\n');

  // Build 3-floor lot: 5 SMALL + 5 MEDIUM + 2 LARGE per floor
  const lot = buildLot(3, 5, 5, 2);
  const service = new ParkingService(
    lot,
    new NearestSpotAllocationStrategy(),
    new DefaultFeeCalculationService()
  );

  console.log(`Lot initialized: ${lot}\n`);
  await service.printAvailabilitySummary();

  // Base time: 9:00 AM
  const t0 = new Date('2024-06-01T09:00:00');

  // ── Check-Ins ──────────────────────────────────────────────────────────────
  console.log('─── Check-Ins ───────────────────────────────────────');
  const [tBike1, tBike2, tCar1, tCar2, tBus1] = await Promise.all([
    service.checkIn(new Vehicle('MH01AB1234', VehicleType.MOTORCYCLE), t0),
    service.checkIn(new Vehicle('MH02CD5678', VehicleType.MOTORCYCLE), minutesAfter(t0, 10)),
    service.checkIn(new Vehicle('MH03EF9012', VehicleType.CAR),        minutesAfter(t0, 15)),
    service.checkIn(new Vehicle('MH04GH3456', VehicleType.CAR),        minutesAfter(t0, 30)),
    service.checkIn(new Vehicle('MH05IJ7890', VehicleType.BUS),        minutesAfter(t0, 60)),
  ]);

  await service.printAvailabilitySummary();

  // ── Check-Outs ─────────────────────────────────────────────────────────────
  console.log('─── Check-Outs ───────────────────────────────────────');

  // Bike1 → 30 min  → 1 hr min  → ₹10
  const p1 = await service.checkOut(tBike1.ticketId, minutesAfter(t0, 30));

  // Car1  → 2h 20m  → 3 hrs     → ₹60
  const p2 = await service.checkOut(tCar1.ticketId, minutesAfter(t0, 140));

  // Bus1  → 3h      → 3 hrs     → ₹150
  const p3 = await service.checkOut(tBus1.ticketId, minutesAfter(t0, 240));

  // Bike2 → 5h 55m  → 6 hrs     → ₹60
  const p4 = await service.checkOut(tBike2.ticketId, minutesAfter(t0, 355));

  // Car2  → 1h 30m  → 2 hrs     → ₹40
  const p5 = await service.checkOut(tCar2.ticketId, minutesAfter(t0, 90));

  await service.printAvailabilitySummary();

  // ── Revenue Summary ─────────────────────────────────────────────────────────
  console.log('═══════════════════════════════════════════════════════');
  console.log('  PAYMENT SUMMARY');
  console.log('═══════════════════════════════════════════════════════');

  let total = 0;
  for (const p of [p1, p2, p3, p4, p5]) {
    const plate = p.ticket.vehicle.licensePlate.padEnd(14);
    const type  = p.ticket.vehicle.vehicleType.name.padEnd(12);
    console.log(`  ${plate} | ${type} | ₹${p.amount.toFixed(2).padStart(6)} | ${p.status}`);
    total += p.amount;
  }

  console.log('───────────────────────────────────────────────────────');
  console.log(`  TOTAL REVENUE             : ₹${total.toFixed(2)}`);
  console.log('═══════════════════════════════════════════════════════');
}

main().catch(console.error);
