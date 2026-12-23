const KM_PER_MILE = 1.609344

/** Distances are kept in kilometers and shown in miles: "0.7 mi", "12 mi". */
export function milesText(km: number): string {
  const miles = km / KM_PER_MILE
  return `${miles < 10 ? miles.toFixed(1) : Math.round(miles)} mi`
}
