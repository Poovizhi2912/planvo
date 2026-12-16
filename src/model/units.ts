import type { UnitSystem } from './types'

const M_TO_FT = 3.280839895

export function metersToDisplay(valueM: number, units: UnitSystem): number {
  return units === 'feet' ? valueM * M_TO_FT : valueM
}

export function displayToMeters(value: number, units: UnitSystem): number {
  return units === 'feet' ? value / M_TO_FT : value
}

export function unitLabel(units: UnitSystem): string {
  return units === 'feet' ? 'ft' : 'm'
}

export function areaLabel(units: UnitSystem): string {
  return units === 'feet' ? 'ft²' : 'm²'
}

export function formatLength(valueM: number, units: UnitSystem, digits = 2): string {
  return `${metersToDisplay(valueM, units).toFixed(digits)} ${unitLabel(units)}`
}

export function formatArea(valueM2: number, units: UnitSystem, digits = 1): string {
  const v = units === 'feet' ? valueM2 * M_TO_FT * M_TO_FT : valueM2
  return `${v.toFixed(digits)} ${areaLabel(units)}`
}