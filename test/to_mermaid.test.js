const { ROBDD } = require('../lib/reduced-ordered-binary-decision-diagrams')

describe('toMermaid', () => {
  const x = ROBDD.variable()
  const y = ROBDD.variable()
  const z = ROBDD.variable()
  const labelToIdentifier = {
    [x._label]: "x",
    [y._label]: "y",
    [z._label]: "z"
  }

  test('returns the value as string for terminals', () => {
    expect(ROBDD.True.toMermaid()).toStrictEqual("stateDiagram-v2\n   true: True\n")
    expect(ROBDD.False.toMermaid()).toStrictEqual("stateDiagram-v2\n   false: False\n")
  })

  test('check the result of the operation on a BDD (1/3)', () => {
    const bdd = ROBDD.or(x, y)

    expect(bdd.toMermaid()).toStrictEqual("stateDiagram-v2\n   1: 0\n   1 --> true: True\n   1 --> 2: False\n   2: 1\n   2 --> true: True\n   2 --> false: False\n   true: True\n   false: False\n")
    expect(bdd.toMermaid(labelToIdentifier)).toStrictEqual("stateDiagram-v2\n   1: x\n   1 --> true: True\n   1 --> 2: False\n   2: y\n   2 --> true: True\n   2 --> false: False\n   true: True\n   false: False\n")
  })

  test('check the result of the operation on a BDD (2/3)', () => {
    const bdd = ROBDD.and(x, y)

    expect(bdd.toMermaid()).toStrictEqual("stateDiagram-v2\n   1: 0\n   1 --> 2: True\n   1 --> false: False\n   2: 1\n   2 --> true: True\n   2 --> false: False\n   true: True\n   false: False\n")
    expect(bdd.toMermaid(labelToIdentifier)).toStrictEqual("stateDiagram-v2\n   1: x\n   1 --> 2: True\n   1 --> false: False\n   2: y\n   2 --> true: True\n   2 --> false: False\n   true: True\n   false: False\n")
  })

  test('check the result of the operation on a BDD (3/3)', () => {
    const bdd = ROBDD.or(ROBDD.and(x, y), z)

    expect(bdd.toMermaid()).toStrictEqual("stateDiagram-v2\n   1: 0\n   1 --> 2: True\n   1 --> 3: False\n   2: 1\n   2 --> true: True\n   2 --> 3: False\n   3: 2\n   3 --> true: True\n   3 --> false: False\n   true: True\n   false: False\n")
    expect(bdd.toMermaid(labelToIdentifier)).toStrictEqual("stateDiagram-v2\n   1: x\n   1 --> 2: True\n   1 --> 3: False\n   2: y\n   2 --> true: True\n   2 --> 3: False\n   3: z\n   3 --> true: True\n   3 --> false: False\n   true: True\n   false: False\n")
  })
})
