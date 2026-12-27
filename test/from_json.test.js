const { ROBDD } = require('../lib/reduced-ordered-binary-decision-diagrams')

describe('fromJSON', () => {
  const x = ROBDD.variable()
  const y = ROBDD.variable()
  const z = ROBDD.variable()

  test('returns the terminals for their equivalent JSON string', () => {
    expect(ROBDD.fromJSON([true])).toBe(ROBDD.True)
    expect(ROBDD.fromJSON([false])).toBe(ROBDD.False)
  })

  test('check the result of the operation on a BDD (1/3)', () => {
    const json = [
        {"id": 1, "label": 0, "then": true, "else": 2},
        {"id": 2, "label": 1, "then": true, "else": false}
    ]
    expect(ROBDD.fromJSON(json)).toEqual(ROBDD.or(x, y))
  })

  test('check the result of the operation on a BDD (2/3)', () => {
    const json = [
        {"id": 1,"label": 0, "then": 2, "else": false},
        {"id": 2,"label": 1, "then": true, "else": false}
    ]

    expect(ROBDD.fromJSON(json)).toEqual(ROBDD.and(x, y))
  })

  test('check the result of the operation on a BDD (3/3)', () => {
    const json = [
        {"id": 1, "label": 0, "then": 2, "else": 3},
        {"id": 2, "label": 1, "then": true, "else": 3},
        {"id": 3, "label": 2, "then": true, "else": false}
    ]

    expect(ROBDD.fromJSON(json)).toEqual(ROBDD.or(ROBDD.and(x, y), z))
  })
})
