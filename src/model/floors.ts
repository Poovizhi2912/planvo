const NAMED_FLOORS = [
  'Ground Floor',
  'First Floor',
  'Second Floor',
  'Third Floor',
  'Fourth Floor',
  'Fifth Floor',
  'Sixth Floor',
  'Seventh Floor',
  'Eighth Floor',
  'Ninth Floor',
  'Tenth Floor',
  'Eleventh Floor',
  'Twelfth Floor',
  'Thirteenth Floor',
  'Fourteenth Floor',
  'Fifteenth Floor',
  'Sixteenth Floor',
  'Seventeenth Floor',
  'Eighteenth Floor',
  'Nineteenth Floor',
  'Twentieth Floor',
]

function ordinal(n: number): string {
  const mod100 = n % 100
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`
  switch (n % 10) {
    case 1:
      return `${n}st`
    case 2:
      return `${n}nd`
    case 3:
      return `${n}rd`
    default:
      return `${n}th`
  }
}

/** Default name for the floor at `index` (0 is ground). */
export function defaultFloorName(index: number): string {
  return NAMED_FLOORS[index] ?? `${ordinal(index)} Floor`
}
