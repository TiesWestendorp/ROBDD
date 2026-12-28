class ROBDD {
  constructor(_label, _then, _else) {
    this._label = _label
    this._then  = _then
    this._else  = _else
  }
  
  static fromJSON(json) {
    if (json.length == 1) {
      return json[0] ? ROBDD.True : ROBDD.False
    }
    const nodesById = new Map()
    for (const entry of json) {
      nodesById.set(entry.id, new ROBDD(entry.label, null, null))
    }
    for (const entry of json) {
      nodesById.get(entry.id)._then = (entry.then == true ? ROBDD.True : (entry.then == false ? ROBDD.False : nodesById.get(entry.then)))
      nodesById.get(entry.id)._else = (entry.else == true ? ROBDD.True : (entry.else == false ? ROBDD.False : nodesById.get(entry.else)))
    }
    return nodesById.get(1)
  }

  toJSON() {
    // Unique identifier association
    const id = (() => {
      let currentId = 0
      const map = new WeakMap()

      return (object) => {
        if (!map.has(object)) {
          map.set(object, ++currentId)
        }

        return map.get(object)
      }
    })();

    let nodes = [];
    let traversedNodes = new Set([]);
    (function addNodeReturnIdentifier(robdd) {
      const robddId = id(robdd);
      
      if (!traversedNodes.has(robddId)) {
        traversedNodes.add(robddId)
        if (robdd.isTerminal) {
          nodes.push(robdd.value)
        } else {
          nodes.push({
            "id": robddId,
            "label": robdd._label,
            "then": robdd._then.isTerminal ? robdd._then.value : addNodeReturnIdentifier(robdd._then),
            "else": robdd._else.isTerminal ? robdd._else.value : addNodeReturnIdentifier(robdd._else)
          })
        }
      }
      return robddId
    })(this);

    return nodes.reverse()
  }

  toMermaid(labelToIdentifier) {
    let text = "stateDiagram-v2\n"

    const json = this.toJSON()
    if (json.length == 1 && typeof(json[0]) == "boolean") {
      text += `   ${json[0]}: ${json[0] ? "True" : "False"}\n`
      return text
    }
    for (const jsonNode of json) {
      text += `   ${jsonNode.id}: ${labelToIdentifier != null ? labelToIdentifier[jsonNode.label] : jsonNode.label}\n`
      text += `   ${jsonNode.id} --> ${jsonNode.then}: True\n`
      text += `   ${jsonNode.id} --> ${jsonNode.else}: False\n`
    }
    text += "   true: True\n"
    text += "   false: False\n"
    return text
  }

  get isTerminal()    { return false }
  get isSatisfiable() { return this !== ROBDD.False }
  get isTautology()   { return this === ROBDD.True  }

  /**
   * Returns the number of satisfying assignments.
   */
  numberOfSatisfyingAssignments(variableLabels) {
    if (this === ROBDD.True) return Math.pow(2, variableLabels.length)
    if (this === ROBDD.False) return 0

    const sortedVariableLabels = [...variableLabels]
    sortedVariableLabels.sort()
    const indicesByVariableLabel = new Map()
    sortedVariableLabels.forEach((label, index) => indicesByVariableLabel.set(label, index))

    // The root node need not be the first (sorted) variable label. All skipped decision variables
    // could be assigned any value.
    const skippedVariableLabelsFactor = Math.pow(2, indicesByVariableLabel.get(this._label))
  
    const count = new Map([[ROBDD.False, 0], [ROBDD.True, 1]])
    return skippedVariableLabelsFactor * (function _numberOfSatisfyingAssignments(bdd) {
      if (count.has(bdd)) return count.get(bdd)
      if (!variableLabels.includes(bdd._label)) throw "Unexpected variable label"

      const labelIndex = indicesByVariableLabel.get(bdd._label)
      let thenFactor, elseFactor

      if (bdd._then === ROBDD.True) {
        thenFactor = Math.pow(2, variableLabels.length - labelIndex - 1)
      } else if (bdd._then === ROBDD.False) {
        thenFactor = 0
      } else {
        thenFactor = Math.pow(2, indicesByVariableLabel.get(bdd._then._label) - labelIndex - 1)
      }

      if (bdd._else === ROBDD.True) {
        elseFactor = Math.pow(2, variableLabels.length - labelIndex - 1)
      } else if (bdd._else === ROBDD.False) {
        elseFactor = 0
      } else {
        elseFactor = Math.pow(2, indicesByVariableLabel.get(bdd._else._label) - labelIndex - 1)
      }

      const result =  thenFactor * _numberOfSatisfyingAssignments(bdd._then) + elseFactor * _numberOfSatisfyingAssignments(bdd._else)
      count.set(bdd, result)
      return result
    })(this, sortedVariableLabels)
  }

  /**
   * Generates all assignments (as Map of variable label to Boolean). Since the ROBDD's are agnostic
   * of all existing labels, the variableLabels must be specified. (E.g. the Boolean formula `True` has
   * 4 solutions in the solution space consisting of two decision variables.)
   */
  *solutions(variableLabels) {
    yield *(function* _solutions(bdd, labeling) {
      if (bdd.isTerminal && bdd.value) {
        // The decisions variables that have not been assigned by the time we reach `True` can take any value
        const unassignedLabels = Array.from(new Set(variableLabels).difference(new Set(labeling.keys())))
        for(const permutation of ROBDD.generateMappedBooleanPermutations(unassignedLabels)) {
          yield new Map([...labeling, ...permutation])
        }
      }
      if (!bdd.isTerminal) {
        if (!variableLabels.includes(bdd._label)) throw "Unexpected variable label"

        yield *_solutions(bdd._then, new Map([...labeling, [bdd._label, true]]))
        yield *_solutions(bdd._else, new Map([...labeling, [bdd._label, false]]))
      }
    })(this, new Map())
  }

  *optimalSolutions(weightByLabel) {
    const labels = Object.keys(weightByLabel).map(x => parseInt(x, 10))
    const optimalPaths = new Map()

    // Recursively find and associate the optimal weight of sub-ROBDDs
    const optimalObjectiveFor = (() => {
      const map = new WeakMap()
      map.set(ROBDD.True, 0)
      map.set(ROBDD.False, -Infinity)

      return (robdd) => {
        if (!map.has(robdd)) {
          // Determine the skipped variable labels when traversing along either branch from the current node.
          const labelsAfterThis = labels.filter(label => label > robdd._label)
          const objectiveOfSkippedVariablesInThenBranch =
            labelsAfterThis.filter(label => (robdd._then.isTerminal || label < robdd._then._label))
                           .reduce((partialSum, label) => partialSum + Math.max(0, weightByLabel[label]), 0)
          const objectiveOfSkippedVariablesInElseBranch =
            labelsAfterThis.filter(label => (robdd._else.isTerminal || label < robdd._else._label))
                           .reduce((partialSum, label) => partialSum + Math.max(0, weightByLabel[label]), 0)

          // The maximum attainable objective for the current node is the maximum of going along either branch, where moving along the
          // 'then'-branch additionally adds the weight of the current node's variable.
          const objectiveAlongThenBranch = optimalObjectiveFor(robdd._then) + objectiveOfSkippedVariablesInThenBranch + weightByLabel[robdd._label]
          const objectiveAlongElseBranch = optimalObjectiveFor(robdd._else) + objectiveOfSkippedVariablesInElseBranch
          const optimalObjective = Math.max(objectiveAlongThenBranch, objectiveAlongElseBranch)
          map.set(robdd,  optimalObjective)

          // The optimal path from the current node is to either set the current variable to 'true' or 'false', or that it doesn't matter.
          const pathsForThis = []
          if (objectiveAlongThenBranch == optimalObjective) pathsForThis.push(true)
          if (objectiveAlongElseBranch == optimalObjective) pathsForThis.push(false)
          optimalPaths.set(robdd, pathsForThis)
        }

        return map.get(robdd)
      }
    })();

    const objectiveOfSkippedVariablesAtStart =
      labels.filter(label => (this.isTerminal || label < this._label))
            .reduce((partialSum, label) => partialSum + Math.max(0, weightByLabel[label]), 0)
    const objective = optimalObjectiveFor(this) + objectiveOfSkippedVariablesAtStart

    if (objective > -Infinity) {
      yield *(function* _solutions(bdd, labeling) {
        if (bdd.isTerminal && bdd.value) {
          const positiveLabels = []
          const negativeLabels = []
          const neutralLabels = []
          for (const label of labels) {
            // Only not yet assigned labels will be considered
            if ([...labeling.keys()].includes(label)) continue

            if (weightByLabel[label] > 0) {
              positiveLabels.push(label)
            } else if (weightByLabel[label] < 0) {
              negativeLabels.push(label)
            } else {
              neutralLabels.push(label)
            }
          }

          for(const permutation of ROBDD.generateMappedBooleanPermutations(neutralLabels)) {
            yield new Map([
              ...labeling,
              // Decision variables with 0 weight can be either true or false
              ...permutation,
              // Decision variables with positive weight should be true
              ...positiveLabels.map(label => [label, true]),
              // Decision variables with negative weight should be false
              ...negativeLabels.map(label => [label, false])
            ])
          }
        }
        if (!bdd.isTerminal) {
          if (!labels.includes(bdd._label)) throw "Unexpected variable label"

          for (const optimalChoice of optimalPaths.get(bdd)) {
            yield *_solutions(optimalChoice ? bdd._then : bdd._else, new Map([...labeling, [bdd._label, optimalChoice]]))
          }
        }
      })(this, new Map())
    }
    return objective
  }

  static cacheReset() {
    ROBDD.cache = {}
  }
  static reset() {
    ROBDD.cacheReset()
    ROBDD.vars = 0
  }
  static variable() {
    return ROBDD.get(ROBDD.vars++, ROBDD.True, ROBDD.False)
  }
  static get(_label, _then, _else) {
    if (_then === _else) {
      return _then
    }
    let robdd
    let cached = ROBDD.cache[_label]
    if (cached) {
      robdd = cached.find(ROBDD => ROBDD._then === _then && ROBDD._else === _else)
      if (!robdd) {
        robdd = new ROBDD(_label, _then, _else)
        cached.push(robdd, ROBDD.noCacheNot(robdd))
      }
    } else {
      robdd = new ROBDD(_label, _then, _else)
      ROBDD.cache[_label] = [robdd, ROBDD.noCacheNot(robdd)]
    }
    return robdd
  }

  /*
   * Negate the ROBDD without caching the result (DO NOT CALL)
   */
  static noCacheNot(A) {
    if (A === ROBDD.True)  return ROBDD.False
    if (A === ROBDD.False) return ROBDD.True
    return new ROBDD(A._label, ROBDD.noCacheNot(A._then), ROBDD.noCacheNot(A._else))
  }

  /*
   * Replace True by _then and False by _else recursively in A
   * TODO: fix
   */
  static conditional(A, _then, _else) {
    if (A === ROBDD.True)       return _then
    if (A === ROBDD.False)      return _else
    if (_then === _else)      return _then
    if (A === _then)          return ROBDD.conditional(A, ROBDD.True, _else)
    if (A === _else)          return ROBDD.conditional(A, _then, ROBDD.False)
    if (A === ROBDD.not(_then)) return ROBDD.conditional(A, ROBDD.False, _else)
    if (A === ROBDD.not(_else)) return ROBDD.conditional(A, _then, ROBDD.True)
    if (_then.isTerminal && _else.isTerminal) {
      return _then.value ? A : ROBDD.not(A)
    }
    let labels = [A._label]
    if (!_then.isTerminal) labels.push(_then._label)
    if (!_else.isTerminal) labels.push(_else._label)
    const rootLabel = Math.min(...labels)
    switch( 4 * (A._label === rootLabel) + 2 * (_then._label === rootLabel) + (_else._label === rootLabel) ) {
      case 1: return ROBDD.get(rootLabel, ROBDD.conditional(A, _then, _else._then),             ROBDD.conditional(A, _then, _else._else))
      case 2: return ROBDD.get(rootLabel, ROBDD.conditional(A, _then._then, _else),             ROBDD.conditional(A, _then._else, _else))
      case 3: return ROBDD.get(rootLabel, ROBDD.conditional(A, _then._then, _else._then),       ROBDD.conditional(A, _then._else, _else._else))
      case 4: return ROBDD.get(rootLabel, ROBDD.conditional(A._then, _then, _else),             ROBDD.conditional(A._else, _then, _else))
      case 5: return ROBDD.get(rootLabel, ROBDD.conditional(A._then, _then, _else._then),       ROBDD.conditional(A._else, _then, _else._else))
      case 6: return ROBDD.get(rootLabel, ROBDD.conditional(A._then, _then._then, _else),       ROBDD.conditional(A._else, _then._then, _else))
      case 7: return ROBDD.get(rootLabel, ROBDD.conditional(A._then, _then._then, _else._then), ROBDD.conditional(A._else, _then._else, _else._else))
    }
  }

  /*
   * Replace all labels according to mapping
   * Precondition: forall label1, label2: label1 < label2 => mapping[label1] < mapping[label2] (where implicitly mapping[label] === label when not label in mapping)
   */
  static substitute(A, mapping) {
    if (A === ROBDD.True)  return ROBDD.True
    if (A === ROBDD.False) return ROBDD.False
    return ROBDD.get(A._label in mapping ? mapping[A._label] : A._label, ROBDD.substitute(A._then, mapping), ROBDD.substitute(A._else, mapping))
  }

  /*
   * Unary + binary boolean operations
   */
  static not(A) {
    if (A === ROBDD.True)  return ROBDD.False
    if (A === ROBDD.False) return ROBDD.True
    return ROBDD.get(A._label, ROBDD.not(A._then), ROBDD.not(A._else))
  }
  static and(A, B) {
    if (A === ROBDD.True)   return B
    if (B === ROBDD.True)   return A
    if (A === ROBDD.False)  return ROBDD.False
    if (B === ROBDD.False)  return ROBDD.False
    if (A === B)            return A
    if (A === ROBDD.not(B)) return ROBDD.False
    if (A._label === B._label) {
      return ROBDD.get(A._label, ROBDD.and(A._then, B._then), ROBDD.and(A._else, B._else))
    } else if (A._label < B._label) {
      return ROBDD.get(A._label, ROBDD.and(A._then, B), ROBDD.and(A._else, B))
    } else {
      return ROBDD.get(B._label, ROBDD.and(A, B._then), ROBDD.and(A, B._else))
    }
  }
  static or(A, B) {
    if (A === ROBDD.True)   return ROBDD.True
    if (B === ROBDD.True)   return ROBDD.True
    if (A === ROBDD.False)  return B
    if (B === ROBDD.False)  return A
    if (A === B)            return A
    if (A === ROBDD.not(B)) return ROBDD.True
    if (A._label === B._label) {
      return ROBDD.get(A._label, ROBDD.or(A._then, B._then), ROBDD.or(A._else, B._else))
    } else if (A._label < B._label) {
      return ROBDD.get(A._label, ROBDD.or(A._then, B), ROBDD.or(A._else, B))
    } else {
      return ROBDD.get(B._label, ROBDD.or(A, B._then), ROBDD.or(A, B._else))
    }
  }
  static eql(A, B) {
    if (A === ROBDD.True)   return B
    if (B === ROBDD.True)   return A
    if (A === ROBDD.False)  return ROBDD.not(B)
    if (B === ROBDD.False)  return ROBDD.not(A)
    if (A === B)            return ROBDD.True
    if (A === ROBDD.not(B)) return ROBDD.False
    if (A._label === B._label) {
      return ROBDD.get(A._label, ROBDD.eql(A._then, B._then), ROBDD.eql(A._else, B._else))
    } else if (A._label < B._label) {
      return ROBDD.get(A._label, ROBDD.eql(A._then, B), ROBDD.eql(A._else, B))
    } else {
      return ROBDD.get(B._label, ROBDD.eql(A, B._then), ROBDD.eql(A, B._else))
    }
  }
  static xor(A, B)  { return ROBDD.not(ROBDD.eql(A, B)) }
  static nor(A, B)  { return ROBDD.not(ROBDD.or(A, B))  }
  static nand(A, B) { return ROBDD.not(ROBDD.and(A, B)) }
  static imp(A, B)  { return ROBDD.or(ROBDD.not(A), B)  }

  /*
   * n-ary boolean operations
   */
  static andN(As) {
    if (As.length === 0) return ROBDD.True
    if (As.length === 1) return As[0]
    if (As[0] === ROBDD.True)  return ROBDD.andN(As.slice(1))
    if (As[0] === ROBDD.False) return ROBDD.False
    return ROBDD.and(ROBDD.andN(As.slice(0, As.length/2)), ROBDD.andN(As.slice(As.length/2)))
  }
  static orN(As) {
    if (As.length === 0) return ROBDD.True
    if (As.length === 1) return As[0]
    if (As[0] === ROBDD.True)  return ROBDD.True
    if (As[0] === ROBDD.False) return ROBDD.orN(As.slice(1))
    return ROBDD.or(ROBDD.orN(As.slice(0, As.length/2)), ROBDD.orN(As.slice(As.length/2)))
  }

  /*
   * Quantifiers
   * Note: Complexity improvement possible for these methods by using binary
   *       rather than linear search, though this should make no difference
   *       in practice.
   * Precondition: labels sorted
   */
  static existsN(A, labels) {
    if (A.isTerminal) return A
    const index = labels.findIndex(label => label >= A._label)
    if (index === -1) return A
    if (A._label === labels[index]) {
      labels = labels.slice(index + 1)
      return ROBDD.or(ROBDD.existsN(A._then, labels), ROBDD.existsN(A._else, labels))
    } else {
      labels = labels.slice(index)
      return ROBDD.get(A._label, ROBDD.existsN(A._then, labels), ROBDD.existsN(A._else, labels))
    }
  }
  static forallN(A, labels) {
    if (A.isTerminal) return A
    const index = labels.findIndex(label => label >= A._label)
    if (index === -1) return A
    if (A._label === labels[index]) {
      labels = labels.slice(index + 1)
      return ROBDD.and(ROBDD.forallN(A._then, labels), ROBDD.forallN(A._else, labels))
    } else {
      labels = labels.slice(index)
      return ROBDD.get(A._label, ROBDD.forallN(A._then, labels), ROBDD.forallN(A._else, labels))
    }
  }

  static *generateMappedBooleanPermutations(array) {
    const n = array.length
    for (let i = 0; i < (1 << n); i++) { // Iterate over all 2^n permutations
      const permutation = new Map()
      for (let j = 0; j < n; j++) { // Use i as a bitmask
        permutation.set(array[j], Boolean((i >> (n - j - 1)) & 1))
      }
      yield permutation
    }
  }

}

ROBDD.reset()
ROBDD.True  = Object.create(ROBDD.prototype, { value: { get: () => true  }, isTerminal: { get: () => true } })
ROBDD.False = Object.create(ROBDD.prototype, { value: { get: () => false }, isTerminal: { get: () => true } })

module.exports.ROBDD = ROBDD
