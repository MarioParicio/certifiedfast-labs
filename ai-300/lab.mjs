// Cost-sensitive threshold experiment on a held-out toy set of 1000 scored parts
// Row schema { score, label } where score is a number in [0, 1]
// and label is 1 for a defective part (positive class) or 0 for a good part

// Each band is [score, label, count]. Counts are chosen so that cutoffs
// 0.3 and 0.6 reproduce the confusion matrices of the worked example
const BANDS = [
  [0.9, 1, 50],
  [0.7, 0, 10],
  [0.6, 1, 10], // exactly on the high cutoff
  [0.6, 0, 5], // exactly on the high cutoff
  [0.45, 1, 8],
  [0.45, 0, 20],
  [0.3, 1, 4], // exactly on the low cutoff
  [0.3, 0, 13], // exactly on the low cutoff
  [0.2, 1, 8],
  [0.1, 0, 872],
]

export const rows = Object.freeze(
  BANDS.flatMap(([score, label, count]) =>
    Array.from({ length: count }, () => Object.freeze({ score, label })),
  ),
)

const ratio = (num, den) => (den === 0 ? null : num / den)
const isCost = (c) => Number.isFinite(c) && c >= 0
const isScore = (s) => typeof s === 'number' && s >= 0 && s <= 1

// A row is predicted defective when score >= threshold (equality counts as positive)
export function evaluate(rows, threshold, fpCost = 5, fnCost = 40) {
  if (!Array.isArray(rows)) throw new TypeError('rows must be an array')
  if (!Number.isFinite(threshold)) throw new RangeError('threshold must be a finite number')
  if (!isCost(fpCost) || !isCost(fnCost)) {
    throw new RangeError('costs must be finite and non-negative')
  }
  let tp = 0
  let fp = 0
  let fn = 0
  let tn = 0
  for (const row of rows) {
    const { score, label } = row ?? {}
    if (!isScore(score) || (label !== 0 && label !== 1)) {
      throw new TypeError('each row needs a score in [0, 1] and a label of 0 or 1')
    }
    const flagged = score >= threshold
    if (label === 1) {
      if (flagged) tp++
      else fn++
    } else if (flagged) fp++
    else tn++
  }
  return {
    tp,
    fp,
    fn,
    tn,
    precision: ratio(tp, tp + fp), // null when nothing is flagged
    recall: ratio(tp, tp + fn), // null when there are no actual positives
    accuracy: ratio(tp + tn, rows.length), // null for an empty set
    cost: fp * fpCost + fn * fnCost,
  }
}
