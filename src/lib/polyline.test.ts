import { expect, it } from 'vitest'
import { decodeLine } from './polyline'

it('reads the format’s published example, longitude first', () => {
  expect(decodeLine('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([[-120.2, 38.5], [-120.95, 40.7], [-126.453, 43.252]])
  expect(decodeLine('')).toEqual([])
})
