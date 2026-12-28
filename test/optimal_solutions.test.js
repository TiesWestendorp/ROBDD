const { ROBDD } = require('../lib/reduced-ordered-binary-decision-diagrams')

describe('optimalSolutions', () => {
  const w = ROBDD.variable()
  const x = ROBDD.variable()
  const y = ROBDD.variable()
  const z = ROBDD.variable()

  test('A single solution is returned if the optimum is unique', () => {
    const variableLabels = [w._label, x._label, y._label, z._label]
    const weightByLabel = {
        [w._label]: 6,
        [x._label]: 1,
        [y._label]: 4,
        [z._label]: 2
    }
    const bdd = ROBDD.or(
        ROBDD.andN([w, x, ROBDD.not(y), ROBDD.not(z)]),
        ROBDD.andN([ROBDD.not(w), ROBDD.not(x), y, z])
    )
    const solutions = bdd.optimalSolutions(variableLabels, weightByLabel)
    expect(solutions.next().value).toEqual(new Map([[w._label, true], [x._label, true], [y._label, false], [z._label, false]]))
    
    const final = solutions.next()
    expect(final.value).toEqual(7)
    expect(final.done).toBe(true)
  })

  test('Multiple solutions are returned if the optimum is not unique', () => {
    const variableLabels = [w._label, x._label, y._label, z._label]
    const weightByLabel = {
        [w._label]: 5,
        [x._label]: 1,
        [y._label]: 4,
        [z._label]: 2
    }
    const bdd = ROBDD.or(
        ROBDD.andN([w, x, ROBDD.not(y), ROBDD.not(z)]),
        ROBDD.andN([ROBDD.not(w), ROBDD.not(x), y, z])
    )
    const solutions = bdd.optimalSolutions(variableLabels, weightByLabel)
    expect(solutions.next().value).toEqual(new Map([[w._label, true], [x._label, true], [y._label, false], [z._label, false]]))
    expect(solutions.next().value).toEqual(new Map([[w._label, false], [x._label, false], [y._label, true], [z._label, true]]))
    
    const final = solutions.next()
    expect(final.value).toEqual(6)
    expect(final.done).toBe(true)
  })

    test('No solutions are returned if none exist', () => {
    const variableLabels = [x._label]
    const weightByLabel = {
        [x._label]: 1
    }
    const bdd = ROBDD.and(x, ROBDD.not(x))
    const solutions = bdd.optimalSolutions(variableLabels, weightByLabel)

    const final = solutions.next()
    expect(final.value).toEqual(-Infinity)
    expect(final.done).toBe(true)
  })

  test('Free choices of positively weighted variables are set to true', () => {
    const variableLabels = [x._label, y._label]
    const weightByLabel = {
        [x._label]: 1,
        [y._label]: 3,
    }
    const bdd = y
    const solutions = bdd.optimalSolutions(variableLabels, weightByLabel)
    expect(solutions.next().value).toEqual(new Map([[x._label, true], [y._label, true]]))
    
    const final = solutions.next()
    expect(final.value).toEqual(4)
    expect(final.done).toBe(true)
  })

  test('Free choices of negatively weighted variables are set to false', () => {
    const variableLabels = [x._label, y._label]
    const weightByLabel = {
        [x._label]: -1,
        [y._label]: 3,
    }
    const bdd = y
    const solutions = bdd.optimalSolutions(variableLabels, weightByLabel)
    expect(solutions.next().value).toEqual(new Map([[x._label, false], [y._label, true]]))

    const final = solutions.next()
    expect(final.value).toEqual(3)
    expect(final.done).toBe(true)
  })
  
  test('Free choices of neutrally weighted variables are set to both true and false', () => {
    const variableLabels = [x._label, y._label]
    const weightByLabel = {
        [x._label]: 0,
        [y._label]: 3,
    }
    const bdd = y
    const solutions = bdd.optimalSolutions(variableLabels, weightByLabel)
    expect(solutions.next().value).toEqual(new Map([[x._label, false], [y._label, true]]))
    expect(solutions.next().value).toEqual(new Map([[x._label, true], [y._label, true]]))
    
    const final = solutions.next()
    expect(final.value).toEqual(3)
    expect(final.done).toBe(true)
  })
})
