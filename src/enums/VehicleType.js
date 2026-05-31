/**
 * VehicleType enum
 *
 * Each vehicle type carries:
 *   - requiredSpotType : the minimum spot size needed
 *   - hourlyRate       : fee per billed hour (in INR)
 */

const SpotType = require('./SpotType');

const VehicleType = Object.freeze({
  MOTORCYCLE: {
    name: 'MOTORCYCLE',
    requiredSpotType: 'SMALL',
    hourlyRate: 10,
  },
  CAR: {
    name: 'CAR',
    requiredSpotType: 'MEDIUM',
    hourlyRate: 20,
  },
  BUS: {
    name: 'BUS',
    requiredSpotType: 'LARGE',
    hourlyRate: 50,
  },
});

module.exports = VehicleType;
