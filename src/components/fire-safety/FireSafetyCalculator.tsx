import { useMemo, useState } from 'react'

type RiskLevel = 'Low' | 'Medium' | 'High'

type CalculationResult = {
  riskScore: number
  riskLevel: RiskLevel
  extinguishers: number
  recommendations: string[]
  extinguisherTypes: string[]
  placementGuidelines: string[]
}

const buildingTypes = [
  'Residential',
  'Commercial',
  'Industrial',
  'Educational',
  'Healthcare',
  'Mixed Use',
  'Warehouse',
  'Office Building',
]

const riskBadgeClass = (riskLevel: RiskLevel) => {
  if (riskLevel === 'Low') return 'fire-safety-badge fire-safety-badge-low'
  if (riskLevel === 'Medium') return 'fire-safety-badge fire-safety-badge-medium'
  return 'fire-safety-badge fire-safety-badge-high'
}

export default function FireSafetyCalculator() {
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

  const generateRecommendations = (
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
      recommendations.push('Install automated fire alarm system with smoke detectors on every floor.')
      recommendations.push('Conduct monthly fire drills and maintain evacuation logs.')
      recommendations.push('Install fire sprinkler system aligned with BCP 2016 guidance.')
    } else if (riskLevel === 'Medium') {
      recommendations.push('Install fire alarm system with smoke detectors.')
      recommendations.push('Conduct quarterly fire safety drills.')
    } else {
      recommendations.push('Install basic smoke detectors in key areas.')
      recommendations.push('Conduct annual fire safety awareness training.')
    }

    if (floorsNum >= 6) {
      recommendations.push('Install fire escape stairways with 2-hour fire rating.')
      recommendations.push('Provide emergency exit signage with backup lighting.')
    } else if (floorsNum >= 3) {
      recommendations.push('Ensure all stairways have fire-resistant doors.')
    }

    if (hasKitchen) {
      recommendations.push('Install Class K fire extinguisher in kitchen areas.')
    }

    if (electricalLevel === 'high') {
      recommendations.push('Conduct electrical safety audit and install surge/circuit protection.')
    }

    if (hasFlammable) {
      recommendations.push('Store flammable materials in approved fire-rated cabinets.')
      recommendations.push('Install Class B extinguishers near flammable storage.')
    }

    if (occupantsNum > 50) {
      recommendations.push('Designate floor wardens and post evacuation maps in common areas.')
    }

    if (areaNum > 5000) {
      recommendations.push('Provide at least two independent fire exits per floor.')
    }

    return recommendations
  }

  const generateExtinguisherTypes = (
    hasKitchen: boolean,
    electricalLevel: 'low' | 'medium' | 'high',
    hasFlammable: boolean,
  ) => {
    const types = ['Class A (ordinary combustibles)']

    if (electricalLevel !== 'low') {
      types.push('Class C (electrical panels, wiring and equipment rooms)')
    }

    if (hasFlammable) {
      types.push('Class B (flammable liquids and solvent storage)')
    }

    if (hasKitchen) {
      types.push('Class K (kitchen/cooking oil fire protection)')
    }

    return types
  }

  const generatePlacementGuidelines = (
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
      return `Floor ${floorNo}: ${count} extinguisher(s), place near exits/stair lobbies and high-risk zones.`
    })

    const rules = [
      'Place one extinguisher per 2,000 sq ft coverage area (minimum one per floor).',
      'Maximum travel distance should not exceed 75 feet to the nearest extinguisher.',
      'Mount extinguisher handles at approximately 3.5 to 5 feet above floor level.',
      'Keep extinguishers visible, unobstructed, and marked with signage.',
    ]

    if (hasKitchen) {
      rules.push('Install at least one Class K extinguisher in kitchen/cooking area.')
    }

    if (hasFlammable) {
      rules.push('Provide Class B extinguishers at flammable storage/handling points.')
    }

    return [...floorPlan, ...rules]
  }

  const calculateRisk = () => {
    const areaNum = Number.parseFloat(area)
    const floorsNum = Number.parseInt(floors, 10)
    const occupantsNum = Number.parseInt(occupants, 10)

    if (!buildingType || !Number.isFinite(areaNum) || !Number.isFinite(floorsNum) || !Number.isFinite(occupantsNum)) {
      setValidationError('Please complete all required fields with valid values.')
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
      riskLevel,
      floorsNum,
      areaNum,
      occupantsNum,
      kitchen === 'yes',
      electrical,
      flammable === 'yes',
    )

    const extinguisherTypes = generateExtinguisherTypes(kitchen === 'yes', electrical, flammable === 'yes')
    const placementGuidelines = generatePlacementGuidelines(extinguishers, floorsNum, kitchen === 'yes', flammable === 'yes')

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
      <p className="fire-safety-description">
        Estimate fire risk and required extinguishers based on building data.
      </p>

      <div className="fire-safety-grid">
        <div className="fire-safety-card">
          <h4>Building Information</h4>

          <label>
            Building Type
            <select value={buildingType} onChange={(event) => setBuildingType(event.target.value)}>
              <option value="">Select building type</option>
              {buildingTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>

          <label>
            Area (sq ft)
            <input type="number" min={1} value={area} onChange={(event) => setArea(event.target.value)} />
          </label>

          <label>
            Number of Floors
            <input type="number" min={1} value={floors} onChange={(event) => setFloors(event.target.value)} />
          </label>

          <label>
            Number of Occupants
            <input type="number" min={1} value={occupants} onChange={(event) => setOccupants(event.target.value)} />
          </label>

          <label>
            Kitchen Present
            <select value={kitchen} onChange={(event) => setKitchen(event.target.value as 'yes' | 'no')}>
              <option value="no">No</option>
              <option value="yes">Yes</option>
            </select>
          </label>

          <label>
            Electrical Load
            <select value={electrical} onChange={(event) => setElectrical(event.target.value as 'low' | 'medium' | 'high')}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </label>

          <label>
            Flammable Materials Stored
            <select value={flammable} onChange={(event) => setFlammable(event.target.value as 'yes' | 'no')}>
              <option value="no">No</option>
              <option value="yes">Yes</option>
            </select>
          </label>

          {validationError && <p className="fire-safety-error">{validationError}</p>}

          <div className="fire-safety-actions">
            <button type="button" onClick={calculateRisk} disabled={!canCalculate}>
              Calculate Risk
            </button>
            <button type="button" className="secondary" onClick={reset}>
              Reset
            </button>
          </div>
        </div>

        <div className="fire-safety-card">
          {result ? (
            <>
              <h4>Assessment Result</h4>
              <div className={riskBadgeClass(result.riskLevel)}>
                <strong>{result.riskLevel} Risk</strong>
                <span>Score: {result.riskScore}</span>
              </div>

              <div className="fire-safety-metric">
                <span>Required Fire Extinguishers</span>
                <strong>{result.extinguishers}</strong>
              </div>

              <h5>Recommended Extinguisher Types (BCP 2016)</h5>
              <ul>
                {result.extinguisherTypes.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>

              <h5>Placement Guidelines</h5>
              <ul>
                {result.placementGuidelines.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>

              <h5>Recommended Actions</h5>
              <ul>
                {result.recommendations.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </>
          ) : (
            <div className="fire-safety-empty">
              Complete the form and click Calculate Risk to generate recommendations.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
