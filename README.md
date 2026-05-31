# 🅿️ Smart Parking Lot System — Low-Level Design

A **JavaScript** backend system for a multi-floor smart parking lot, built using clean OOP, design patterns, and async concurrency primitives.

## 📋 Problem Statement

Design a backend for a smart urban parking lot that:
- Automatically assigns spots based on **vehicle size** (Motorcycle / Car / Bus)
- Records **check-in and check-out** timestamps
- Calculates **parking fees** based on duration and vehicle type
- Updates **real-time availability** as vehicles enter and leave
- Handles **concurrent** vehicle operations safely

---

## 🏗️ Architecture & Design

### Class Diagram

```
ParkingLot
  └── ParkingFloor (1..*)    ← per-floor AsyncMutex
        └── ParkingSpot (1..*)

Vehicle ──→ Ticket   (check-in)
Ticket  ──→ Payment  (check-out)

ParkingService
  ├── uses: SpotAllocationStrategy  (Strategy Pattern)
  └── uses: FeeCalculationService   (Strategy Pattern)
```

### Design Patterns Used

| Pattern | Where | Why |
|---|---|---|
| **Strategy** | `SpotAllocationStrategy` | Swap allocation algorithms without touching service |
| **Strategy** | `FeeCalculationService` | Plug in surge pricing, flat rate, etc. |
| **Template Method** | Base class + subclass | Enforce contract on all strategy implementations |
| **Immutable Object** | `Vehicle`, `Ticket` | Prevent accidental state mutation |

---

## 📦 Project Structure

```
smart-parking-lot-system/
├── src/
│   ├── enums/
│   │   ├── VehicleType.js         # MOTORCYCLE, CAR, BUS (+ hourly rate)
│   │   ├── SpotType.js            # SMALL, MEDIUM, LARGE
│   │   └── PaymentStatus.js       # PENDING, COMPLETED
│   ├── models/
│   │   ├── Vehicle.js             # Immutable: licensePlate + vehicleType
│   │   ├── ParkingSpot.js         # spot state (occupied/vacant)
│   │   ├── ParkingFloor.js        # floor + spots + AsyncMutex
│   │   ├── ParkingLot.js          # aggregate root
│   │   ├── Ticket.js              # issued at check-in (immutable)
│   │   └── Payment.js             # generated at check-out
│   ├── strategies/
│   │   ├── SpotAllocationStrategy.js           # abstract base
│   │   └── NearestSpotAllocationStrategy.js    # ground-floor-first
│   ├── services/
│   │   ├── FeeCalculationService.js            # abstract base
│   │   ├── DefaultFeeCalculationService.js     # hourly + ceiling
│   │   └── ParkingService.js                   # orchestrator
│   ├── errors/
│   │   ├── ParkingFullError.js
│   │   └── InvalidTicketError.js
│   ├── utils/
│   │   └── AsyncMutex.js          # zero-dependency promise-based mutex
│   └── index.js                   # demo driver
└── tests/
    ├── ParkingService.test.js     # 11 integration tests
    ├── FeeCalculation.test.js     # 15 unit tests (incl. parameterized)
    └── Concurrency.test.js        # 3 async concurrency stress tests
```

---

## 🔑 Key Design Decisions

### 1. Spot Allocation Algorithm
**Nearest-First** (`NearestSpotAllocationStrategy`):
- Scans floors in ascending order (ground floor first)
- Picks the first unoccupied spot matching the vehicle's required type
- Complexity: **O(F × S)** — F = floors, S = spots per floor
- Atomic: spot marking happens **inside the per-floor AsyncMutex**

```
New vehicle arrives → determine SpotType → iterate floors →
acquire floor mutex → find free spot → park() → release mutex → issue Ticket
```

### 2. Fee Calculation
```
fee = ceil(max(durationMinutes, 60) / 60) × hourlyRate
```

| Vehicle | Rate | 30 min | 1h | 1h 5m | 3h |
|---|---|---|---|---|---|
| Motorcycle | ₹10/hr | ₹10 | ₹10 | ₹20 | ₹30 |
| Car | ₹20/hr | ₹20 | ₹20 | ₹40 | ₹60 |
| Bus | ₹50/hr | ₹50 | ₹50 | ₹100 | ₹150 |

### 3. Concurrency Model

JavaScript is single-threaded, but async code (I/O, DB writes) can interleave.

| Mechanism | Purpose |
|---|---|
| `AsyncMutex` (per-floor, FIFO) | Prevents interleaved async allocations/releases on the same floor |
| `Map` for active tickets | O(1) ticket lookup; safe under mutex-protected mutations |
| `Promise.all` / `Promise.allSettled` | Concurrent check-in processing without blocking |
| Different floors → different mutexes | Floor 1 and Floor 2 can be processed simultaneously |

#### Custom `AsyncMutex` (zero-dependency)
```js
const release = await floor.mutex.acquire();
try {
  // critical section — only one caller here at a time
  spot.park(vehicle);
} finally {
  release(); // FIFO queue wakes next waiter
}
```

---

## 🗄️ Database Schema (Conceptual)

```sql
CREATE TABLE parking_spots (
    spot_id      VARCHAR(20) PRIMARY KEY,
    floor_number INT NOT NULL,
    spot_type    ENUM('SMALL', 'MEDIUM', 'LARGE') NOT NULL,
    is_occupied  BOOLEAN DEFAULT FALSE
);

CREATE TABLE vehicles (
    license_plate VARCHAR(20) PRIMARY KEY,
    vehicle_type  ENUM('MOTORCYCLE', 'CAR', 'BUS') NOT NULL
);

CREATE TABLE tickets (
    ticket_id     VARCHAR(10) PRIMARY KEY,
    license_plate VARCHAR(20) REFERENCES vehicles(license_plate),
    spot_id       VARCHAR(20) REFERENCES parking_spots(spot_id),
    entry_time    TIMESTAMP NOT NULL
);

CREATE TABLE payments (
    payment_id VARCHAR(10) PRIMARY KEY,
    ticket_id  VARCHAR(10) REFERENCES tickets(ticket_id),
    exit_time  TIMESTAMP NOT NULL,
    amount     DECIMAL(10, 2) NOT NULL,
    status     ENUM('PENDING', 'COMPLETED') DEFAULT 'COMPLETED'
);
```

---

## 🚀 How to Run

### Prerequisites
- Node.js 18+

### Install dependencies
```bash
npm install
```

### Run the demo
```bash
npm start
```

### Run all tests
```bash
npm test
```

### Expected demo output
```
════════════════════════════════════════════════════
       Smart Parking Lot System — Demo
════════════════════════════════════════════════════

[CHECK-IN]  MH01AB1234     → Spot F1-S001   (Floor 1) | Ticket: XXXXXXXX
[CHECK-IN]  MH02CD5678     → Spot F1-S002   (Floor 1) | Ticket: XXXXXXXX
...
[CHECK-OUT] MH01AB1234     | Ticket: ... | Duration: 0h 30m     | Fee: ₹10.00
...
  TOTAL REVENUE             : ₹320.00
```

---

## 🧪 Test Coverage

| File | Tests | What's Covered |
|---|---|---|
| `ParkingService.test.js` | 11 | Check-in/out, full lot, duplicate exit, availability |
| `FeeCalculation.test.js` | 15 | All vehicle types, ceiling, min billing, edge cases, parameterized |
| `Concurrency.test.js` | 3 | No double-assignment, consistent availability, surplus rejection |

---

## 🔄 Extending the System

| Feature | How to add |
|---|---|
| EV charging preference | `class EVPriorityStrategy extends SpotAllocationStrategy` |
| Surge pricing | `class SurgeFeeCalculationService extends FeeCalculationService` |
| Multi-lot support | Add a `ParkingLotRepository` and route by city zone |
| REST API | Wrap `ParkingService` in Express.js controllers |
| Persistence | Replace in-memory `Map` with a DB-backed repository |
