export function calculateTripCo2AvoidedKg(
  distanceKm: number,
  replacedFactorGPerKm: number,
  chosenFactorGPerKm: number,
): number {
  if (
    !Number.isFinite(distanceKm) ||
    !Number.isFinite(replacedFactorGPerKm) ||
    !Number.isFinite(chosenFactorGPerKm) ||
    distanceKm <= 0
  ) {
    return 0;
  }
  const diffG = Math.max(0, replacedFactorGPerKm - chosenFactorGPerKm);
  return Math.round(((diffG * distanceKm) / 1000) * 100) / 100;
}
