import { describe, expect, it } from 'vitest'
import { sanitizeLedger } from './useWishlist'

describe('sanitizeLedger', () => {
  it('keeps good deposits and drops anything broken', () => {
    expect(sanitizeLedger({
      w1: [{ amount: 100, at: 1 }, { amount: 'x', at: 2 }, null, { amount: -5, at: 3 }, { amount: 20, at: 4 }],
      w2: 5,
      w3: [],
      w4: [{ amount: Infinity, at: 1 }],
    })).toEqual({ w1: [{ amount: 100, at: 1 }, { amount: 20, at: 4 }] })
  })
  it('turns anything that is not a ledger into an empty one', () => {
    expect(sanitizeLedger(undefined)).toEqual({})
    expect(sanitizeLedger('x')).toEqual({})
    expect(sanitizeLedger([1, 2])).toEqual({})
  })
})
