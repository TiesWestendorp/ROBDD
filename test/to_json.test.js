const { ROBDD } = require('../lib/reduced-ordered-binary-decision-diagrams')

describe('toJSON', () => {
  const x = ROBDD.variable()
  const y = ROBDD.variable()
  const z = ROBDD.variable()

  test('returns the value as string for terminals', () => {
    expect(JSON.stringify(ROBDD.True)).toBe("[true]")
    expect(JSON.stringify(ROBDD.False)).toBe("[false]")
  })

  test('check the result of the operation on a BDD (1/3)', () => {
    const bdd = ROBDD.or(x, y)

    expect(JSON.stringify(bdd)).toStrictEqual("[{\"id\":1,\"label\":0,\"then\":true,\"else\":2},{\"id\":2,\"label\":1,\"then\":true,\"else\":false}]")
  })

  test('check the result of the operation on a BDD (2/3)', () => {
    const bdd = ROBDD.and(x, y)

    expect(JSON.stringify(bdd)).toStrictEqual("[{\"id\":1,\"label\":0,\"then\":2,\"else\":false},{\"id\":2,\"label\":1,\"then\":true,\"else\":false}]")
  })

  test('check the result of the operation on a BDD (3/3)', () => {
    const bdd = ROBDD.or(ROBDD.and(x, y), z)

    expect(JSON.stringify(bdd)).toStrictEqual("[{\"id\":1,\"label\":0,\"then\":2,\"else\":3},{\"id\":2,\"label\":1,\"then\":true,\"else\":3},{\"id\":3,\"label\":2,\"then\":true,\"else\":false}]")
  })
})
