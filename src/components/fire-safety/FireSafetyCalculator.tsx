import { useMemo, useState } from 'react'
import type { AppLocaleStrings } from '../../i18n/appLocale'

type FireSafetyLabels = AppLocaleStrings['fireSafety']

type RiskLevel = 'Low' | 'Medium' | 'High'

type CalculationResult = {
  riskScore: number
  riskLevel: RiskLevel
  extinguishers: number
  recommendations: string[]
  extinguisherTypes: string[]
  placementGuidelines: string[]
}

const BUILDING_TYPE_VALUES = [
  'Residential',
  'Commercial',
  'Industrial',
  'Educational',
  'Healthcare',
  'Mixed Use',
  'Warehouse',
  'Office Building',
] as const

const riskBadgeClass = (riskLevel: RiskLevel) => {
  if (riskLevel === 'Low') return 'fire-safety-badge fire-safety-badge-low'
  if (riskLevel === 'Medium') return 'fire-safety-badge fire-safety-badge-medium'
  return 'fire-safety-badge fire-safety-badge-high'
}

const riskBadgeLabel = (labels: FireSafetyLabels, riskLevel: RiskLevel) => {
  if (riskLevel === 'Low') return labels.riskLowBadge
  if (riskLevel === 'Medium') return labels.riskMediumBadge
  return labels.riskHighBadge
}

const generateRecommendations = (
  labels: FireSafetyLabels,
  riskLevel: RiskLevel,
  floorsNum: number,
  areaNum: number,
  occupantsNum: number,
  hasKitchen: boolean,
  electricalLevel: 'low' | 'medium' | 'high',
  hasFlammable: boolean,
) => {
  const recommendations: string[] = []

  if (riskLevel === 'High') {
    recommendations.push(labels.recoHigh1, labels.recoHigh2, labels.recoHigh3)
  } else if (riskLevel === 'Medium') {
    recommendations.push(labels.recoMed1, labels.recoMed2)
  } else {
    recommendations.push(labels.recoLow1, labels.recoLow2)
  }

  if (floorsNum >= 6) {
    recommendations.push(labels.recoFloors6a, labels.recoFloors6b)
  } else if (floorsNum >= 3) {
    recommendations.push(labels.recoFloors3)
  }

  if (hasKitchen) {
    recommendations.push(labels.recoKitchen)
  }

  if (electricalLevel === 'high') {
    recommendations.push(labels.recoElectrical)
  }

  if (hasFlammable) {
    recommendations.push(labels.recoFlammable1, labels.recoFlammable2)
  }

  if (occupantsNum > 50) {
    recommendations.push(labels.recoOccupants)
  }

  if (areaNum > 5000) {
    recommendations.push(labels.recoArea)
  }

  return recommendations
}

const generateExtinguisherTypes = (
  labels: FireSafetyLabels,
  hasKitchen: boolean,
  electricalLevel: 'low' | 'medium' | 'high',
  hasFlammable: boolean,
) => {
  const types = [labels.extinguisherClassA]

  if (electricalLevel !== 'low') {
    types.push(labels.extinguisherClassC)
  }

  if (hasFlammable) {
    types.push(labels.extinguisherClassB)
  }

  if (hasKitchen) {
    types.push(labels.extinguisherClassK)
  }

  return types
}

const generatePlacementGuidelines = (
  labels: FireSafetyLabels,
  totalExtinguishers: number,
  floorsNum: number,
  hasKitchen: boolean,
  hasFlammable: boolean,
) => {
  const basePerFloor = Math.max(1, Math.floor(totalExtinguishers / floorsNum))
  const remainder = Math.max(0, totalExtinguishers - basePerFloor * floorsNum)

  const floorPlan = Array.from({ length: floorsNum }).map((_, index) => {
    const floorNo = index + 1
    const count = basePerFloor + (index < remainder ? 1 : 0)
    return labels.floorPlanLine.replace('{floor}', String(floorNo)).replace('{count}', String(count))
  })

  const rules = [
    labels.placementRule1,
    labels.placementRule2,
    labels.placementRule3,
    labels.placementRule4,
  ]

  if (hasKitchen) {
    rules.push(labels.placementKitchen)
  }

  if (hasFlammable) {
    rules.push(labels.placementFlammable)
  }

  return [...floorPlan, ...rules]
}

type FireSafetyCalculatorProps = {
  labels: FireSafetyLabels
}

export default function FireSafetyCalculator({ labels }: FireSafetyCalculatorProps) {
  const [buildingType, setBuildingType] = useState('')
  const [area, setArea] = useState('')
  const [floors, setFloors] = useState('')
  const [occupants, setOccupants] = useState('')
  const [kitchen, setKitchen] = useState<'yes' | 'no'>('no')
  const [electrical, setElectrical] = useState<'low' | 'medium' | 'high'>('low')
  const [flammable, setFlammable] = useState<'yes' | 'no'>('no')
  const [result, setResult] = useState<CalculationResult | null>(null)
  const [validationError, setValidationError] = useState('')

  const canCalculate = useMemo(
    () => Boolean(buildingType && Number(area) > 0 && Number(floors) > 0 && Number(occupants) > 0),
    [buildingType, area, floors, occupants],
  )

  const calculateRisk = () => {
    const areaNum = Number.parseFloat(area)
    const floorsNum = Number.parseInt(floors, 10)
    const occupantsNum = Number.parseInt(occupants, 10)

    if (!buildingType || !Number.isFinite(areaNum) || !Number.isFinite(floorsNum) || !Number.isFinite(occupantsNum)) {
      setValidationError(labels.validationError)
      return
    }

    setValidationError('')

    let riskScore = 0

    if (floorsNum >= 3) riskScore += 2
    if (floorsNum >= 6) riskScore += 3

    if (occupantsNum > 10) riskScore += 2
    if (occupantsNum > 50) riskScore += 3

    if (areaNum > 2000) riskScore += 2
    if (areaNum > 5000) riskScore += 3

    if (kitchen === 'yes') riskScore += 2
    if (electrical === 'high') riskScore += 3
    if (flammable === 'yes') riskScore += 4

    let riskLevel: RiskLevel = 'Low'
    if (riskScore > 8) {
      riskLevel = 'High'
    } else if (riskScore > 4) {
      riskLevel = 'Medium'
    }

    let extinguishers = Math.ceil(areaNum / 2000)
    if (floorsNum > 1) extinguishers += floorsNum
    if (riskLevel === 'High') extinguishers += 2
    if (kitchen === 'yes') extinguishers += 1

    const recommendations = generateRecommendations(
      labels,
      riskLevel,
      floorsNum,
      areaNum,
      occupantsNum,
      kitchen === 'yes',
      electrical,
      flammable === 'yes',
    )

    const extinguisherTypes = generateExtinguisherTypes(labels, kitchen === 'yes', electrical, flammable === 'yes')
    const placementGuidelines = generatePlacementGuidelines(labels, extinguishers, floorsNum, kitchen === 'yes', flammable === 'yes')

    setResult({
      riskScore,
      riskLevel,
      extinguishers,
      recommendations,
      extinguisherTypes,
      placementGuidelines,
    })
  }

  const reset = () => {
    setBuildingType('')
    setArea('')
    setFloors('')
    setOccupants('')
    setKitchen('no')
    setElectrical('low')
    setFlammable('no')
    setResult(null)
    setValidationError('')
  }

  return (
    <div className="fire-safety-root">
      <p className="fire-safety-description">{labels.description}</p>

      <div className="fire-safety-grid">
        <div className="fire-safety-card">
          <h4>{labels.buildingInformation}</h4>

          <label>
            {labels.buildingType}
            <select value={buildingType} onChange={(event) => setBuildingType(event.target.value)}>
              <option value="">{labels.selectBuildingType}</option>
              {BUILDING_TYPE_VALUES.map((value, index) => (
                <option key={value} value={value}>
                  {labels.buildingTypes[index] ?? value}
                </option>
              ))}
            </select>
          </label>

          <label>
            {labels.areaSqFt}
            <input type="number" min={1} value={area} onChange={(event) => setArea(event.target.value)} />
          </label>

          <label>
            {labels.numberOfFloors}
            <input type="number" min={1} value={floors} onChange={(event) => setFloors(event.target.value)} />
          </label>

          <label>
            {labels.numberOfOccupants}
            <input type="number" min={1} value={occupants} onChange={(event) => setOccupants(event.target.value)} />
          </label>

          <label>
            {labels.kitchenPresent}
            <select value={kitchen} onChange={(event) => setKitchen(event.target.value as 'yes' | 'no')}>
              <option value="no">{labels.optionNo}</option>
              <option value="yes">{labels.optionYes}</option>
            </select>
          </label>

          <label>
            {labels.electricalLoad}
            <select value={electrical} onChange={(event) => setElectrical(event.target.value as 'low' | 'medium' | 'high')}>
              <option value="low">{labels.electricalLow}</option>
              <option value="medium">{labels.electricalMedium}</option>
              <option value="high">{labels.electricalHigh}</option>
            </select>
          </label>

          <label>
            {labels.flammableMaterialsStored}
            <select value={flammable} onChange={(event) => setFlammable(event.target.value as 'yes' | 'no')}>
              <option value="no">{labels.optionNo}</option>
              <option value="yes">{labels.optionYes}</option>
            </select>
          </label>

          {validationError && <p className="fire-safety-error">{validationError}</p>}

          <div className="fire-safety-actions">
            <button type="button" onClick={calculateRisk} disabled={!canCalculate}>
              {labels.calculateRisk}
            </button>
            <button type="button" className="secondary" onClick={reset}>
              {labels.reset}
            </button>
          </div>
        </div>

        <div className="fire-safety-card">
          {result ? (
            <>
              <h4>{labels.assessmentResult}</h4>
              <div className={riskBadgeClass(result.riskLevel)}>
                <strong>{riskBadgeLabel(labels, result.riskLevel)}</strong>
                <span>
                  {labels.scoreLabel} {result.riskScore}
                </span>
              </div>

              <div className="fire-safety-metric">
                <span>{labels.requiredFireExtinguishers}</span>
                <strong>{result.extinguishers}</strong>
              </div>

              <h5>{labels.recommendedExtinguisherTypes}</h5>
              <ul>
                {result.extinguisherTypes.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>

              <h5>{labels.placementGuidelinesHeading}</h5>
              <ul>
                {result.placementGuidelines.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>

              <h5>{labels.recommendedActions}</h5>
              <ul>
                {result.recommendations.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </>
          ) : (
            <div className="fire-safety-empty">{labels.emptyState}</div>
          )}
        </div>
      </div>
    </div>
  )
}
