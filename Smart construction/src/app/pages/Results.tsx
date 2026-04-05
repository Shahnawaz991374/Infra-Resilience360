import { useLocation, Link } from 'react-router';
import { ArrowLeft, MapPin, Home, Truck, Users, Clock, DollarSign, CheckCircle2, Shield, Hammer, ChevronDown, ChevronUp } from 'lucide-react';
import { calculateConstructionPlan, ConstructionInput } from '../utils/calculator';
import { useEffect, useMemo, useState } from 'react';
import ModuleBackground from '../components/ModuleBackground';
import { fetchProvinceRates } from '../utils/provinceRates';
import { normalizeFormData } from '../utils/formDataNormalizer';

function NoData({ message = 'Please complete the planner form first.' }: { message?: string }) {
  return (
    <ModuleBackground>
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">No Data Available</h2>
          <p className="text-gray-600 mb-6">{message}</p>
          <Link
            to="/planner"
            className="inline-flex items-center gap-2 bg-indigo-600 text-white px-6 py-3 rounded-lg hover:bg-indigo-700 transition-colors"
          >
            Go to Planner
          </Link>
        </div>
      </div>
    </ModuleBackground>
  );
}

export default function Results() {
  const location = useLocation();
  const rawData = location.state;
  const [expandedTips, setExpandedTips] = useState<string[]>([]);
  const [expandedSteps, setExpandedSteps] = useState(true);
  const [rates, setRates] = useState<Record<string, number>>({});
  const [materials, setMaterials] = useState<Record<string, number>>({});
  const [liveTotalCost, setLiveTotalCost] = useState(0);

  if (!rawData) {
    return <NoData />;
  }

  const formData = normalizeFormData(rawData as ConstructionInput & Record<string, unknown>);

  if (!formData || !formData.totalArea) {
    console.error('Invalid formData');
    return <NoData message="Unable to process planner data. Please re-open planner and submit again." />;
  }

  const results = calculateConstructionPlan(formData as ConstructionInput);
  const materialObject = useMemo(
    () => ({
      bricks: results?.materials?.bricks ?? 0,
      cementBags: results?.materials?.cementBags ?? 0,
      sandCft: results?.materials?.sand ?? (results?.materials as Record<string, number> | undefined)?.sandCft ?? 0,
      aggregateCft: results?.materials?.aggregate ?? (results?.materials as Record<string, number> | undefined)?.aggregateCft ?? 0,
      steelKg: results?.materials?.steel ?? (results?.materials as Record<string, number> | undefined)?.steelKg ?? 0,
      tiles: results?.materials?.tileCount ?? (results?.materials as Record<string, number> | undefined)?.tiles ?? 0,
      plasterSqFt: results?.materials?.plasterAreaSqFt ?? (results?.materials as Record<string, number> | undefined)?.plasterSqFt ?? 0,
      doors: results?.materials?.doorsCount ?? (results?.materials as Record<string, number> | undefined)?.doors ?? 0,
      windows: results?.materials?.windowsCount ?? (results?.materials as Record<string, number> | undefined)?.windows ?? 0,
      concreteCft: results?.materials?.concreteCft ?? 0,
      paintSqFt: results?.materials?.paintSqFt ?? 0,
      tilesSqFt: results?.materials?.tilesSqFt ?? 0,
      tileCount: results?.materials?.tileCount ?? 0,
      doorsCount: results?.materials?.doorsCount ?? 0,
      windowsCount: results?.materials?.windowsCount ?? 0,
      waterproofAreaSqFt: results?.materials?.waterproofAreaSqFt ?? 0,
      woodCft: results?.materials?.woodCft ?? 0,
      gaderCount: results?.materials?.gaderCount ?? 0,
      beamConcreteCft: results?.materials?.beamConcreteCft ?? 0,
      columnConcreteCft: results?.materials?.columnConcreteCft ?? 0,
      gravelCft: results?.materials?.gravelCft ?? 0,
      bitumenSqFt: results?.materials?.bitumenSqFt ?? 0,
      insulationSqFt: results?.materials?.insulationSqFt ?? 0,
    }),
    [
      results.materials.bricks,
      results.materials.cementBags,
      results.materials.sand,
      results.materials.aggregate,
      results.materials.steel,
      results.materials.concreteCft,
      results.materials.plasterAreaSqFt,
      results.materials.paintSqFt,
      results.materials.tilesSqFt,
      results.materials.tileCount,
      results.materials.doorsCount,
      results.materials.windowsCount,
      results.materials.waterproofAreaSqFt,
      results.materials.woodCft,
      results.materials.gaderCount,
      results.materials.beamConcreteCft,
      results.materials.columnConcreteCft,
      results.materials.gravelCft,
      results.materials.bitumenSqFt,
      results.materials.insulationSqFt,
    ],
  );

  useEffect(() => {
    let cancelled = false;
    const initializeRates = async () => {
      setMaterials(materialObject);
      try {
        const fetched = await fetchProvinceRates(formData.location?.province || 'Punjab', materialObject);
        if (cancelled) return;
        setRates({ ...fetched.materialRates });
      } catch {
        if (cancelled) return;
        setRates({ ...(formData.rates?.materialRates ?? {}) });
      }
    };
    initializeRates();
    return () => {
      cancelled = true;
    };
  }, [formData.location?.province, materialObject]);

  useEffect(() => {
    if (!Object.keys(rates).length || !Object.keys(materials).length) return;

    const cost =
      (materials.bricks * (rates.brickPerPiece ?? 0)) +
      (materials.cementBags * (rates.cementPerBag ?? 0)) +
      (materials.sandCft * (rates.sandPerCft ?? 0)) +
      (materials.aggregateCft * (rates.aggregatePerCft ?? 0)) +
      (materials.steelKg * (rates.steelPerKg ?? 0)) +
      (materials.concreteCft * (rates.concretePerCft ?? 0)) +
      (materials.plasterSqFt * (rates.plasterPerSqFt ?? 0)) +
      (materials.paintSqFt * (rates.paintPerSqFt ?? 0)) +
      (materials.tilesSqFt * (rates.tilePerSqFt ?? 0)) +
      (materials.doorsCount * (rates.doorWoodPerUnit ?? 0)) +
      (materials.windowsCount * (rates.windowAluminumPerUnit ?? 0)) +
      (materials.waterproofAreaSqFt * (rates.waterproofPerSqFt ?? 0)) +
      (materials.woodCft * (rates.woodPerCft ?? 0)) +
      (materials.gaderCount * (rates.gaderPerPiece ?? 0)) +
      (materials.beamConcreteCft * (rates.beamConcretePerCft ?? 0)) +
      (materials.columnConcreteCft * (rates.columnConcretePerCft ?? 0));

    setLiveTotalCost(Math.round(cost));
  }, [rates, materials]);

  const updateRate = (key: string, value: string) => {
    setRates((prev) => ({
      ...prev,
      [key]: Math.max(0, Number(value) || 0),
    }));
  };
  const roomTemplates = formData.roomTemplates ?? [];
  const totalConfiguredRooms = Math.max(
    1,
    Number(formData.totalRooms ?? roomTemplates.reduce((sum, room) => sum + room.count, 0) ?? formData.rooms),
  );
  const totalTemplateArea = roomTemplates.reduce(
    (sum, room) => sum + room.lengthFt * room.widthFt * room.count,
    0,
  );
  const totalDoors = results.openings.totalDoors;
  const totalWindows = results.openings.totalWindows;
  const spaceWiseTotal = results.spaceCosts.reduce((sum, item) => sum + item.total, 0);
  const grandTotal = spaceWiseTotal + results.boundaryWallCost + results.loungeCost;

  const toggleTip = (category: string) => {
    if (expandedTips.includes(category)) {
      setExpandedTips(expandedTips.filter((c) => c !== category));
    } else {
      setExpandedTips([...expandedTips, category]);
    }
  };

  const getConstructionTypeName = (type: string) => {
    const types: { [key: string]: string } = {
      masonry_gader: 'Masonry with Gader/T-beam roof',
      masonry_confined: 'Masonry + Reinforced Columns',
      mud_house: 'Mud house (Kacha)',
      rcc_frame: 'RCC frame structure',
    };
    return types[type] || type;
  };

  const getSoilName = (soil: string) => {
    const soils: { [key: string]: string } = {
      sandy: 'Sandy',
      clay: 'Clay',
      rocky: 'Rocky',
      mixed: 'Mixed',
    };
    return soils[soil] || soil;
  };

  return (
    <ModuleBackground>
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <Link
            to="/planner"
            className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Planner
          </Link>

          <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">
            Your Construction Plan
          </h1>
          <p className="text-gray-600">Detailed estimates and recommendations for your project</p>
        </div>

        {/* Project Summary */}
        <div className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-2xl p-6 md:p-8 mb-6 text-white">
          <h2 className="text-2xl font-bold mb-4">Project Summary</h2>
          <div className="grid md:grid-cols-3 gap-4">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 mt-1 flex-shrink-0" />
              <div>
                <div className="text-sm text-indigo-100">Location</div>
                <div className="font-semibold">
                  {formData.location.district && `${formData.location.district}, `}
                  {formData.location.province}
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Home className="w-5 h-5 mt-1 flex-shrink-0" />
              <div>
                <div className="text-sm text-indigo-100">Construction Type</div>
                <div className="font-semibold">{getConstructionTypeName(formData.constructionType)}</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Hammer className="w-5 h-5 mt-1 flex-shrink-0" />
              <div>
                <div className="text-sm text-indigo-100">Specifications</div>
                <div className="font-semibold">
                  {totalConfiguredRooms} rooms across {roomTemplates.length || 1} templates
                </div>
                <div className="text-xs text-indigo-100 mt-1">
                  Plot: {(formData.totalPlotAreaSqFt ?? results.totalArea).toLocaleString()} sq ft | Built-up templates: {Math.round(totalTemplateArea || results.totalArea)} sq ft
                </div>
                <div className="text-xs text-indigo-100">
                  Openings: {totalDoors} doors, {totalWindows} windows | Boundary wall: {formData.boundaryWall?.enabled ? 'Enabled' : 'Disabled'}
                </div>
                <div className="text-xs text-indigo-100">
                  Floor: {formData.floorConfig?.floorType ?? 'tiles'} | Ceiling: {formData.ceilingConfig?.ceilingType ?? 'rcc_slab'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Key Metrics */}
        <div className="grid md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-xl p-6 shadow-md">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                <Home className="w-5 h-5 text-blue-600" />
              </div>
              <div className="text-sm text-gray-600">Total Area</div>
            </div>
            <div className="text-2xl font-bold text-gray-900">{results.totalArea} sq ft</div>
            <div className="text-xs text-gray-500 mt-1">Floor area: {results.geometry.floorAreaSqFt.toFixed(1)} sq ft</div>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-md">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                <DollarSign className="w-5 h-5 text-green-600" />
              </div>
              <div className="text-sm text-gray-600">Est. Cost</div>
            </div>
            <div className="text-2xl font-bold text-gray-900">
              ₨{results.estimatedCost.toLocaleString()}
            </div>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-md">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                <Users className="w-5 h-5 text-purple-600" />
              </div>
              <div className="text-sm text-gray-600">Labor</div>
            </div>
            <div className="text-2xl font-bold text-gray-900">{results.labor.workers}</div>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-md">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                <Clock className="w-5 h-5 text-orange-600" />
              </div>
              <div className="text-sm text-gray-600">Duration</div>
            </div>
            <div className="text-2xl font-bold text-gray-900">{results.labor.days}</div>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-xl p-6 shadow-md">
            <div className="text-sm text-gray-600 mb-1">Room Distribution</div>
            <div className="text-sm text-gray-800">Kitchens: <span className="font-semibold">{results.roomCountSummary.kitchens}</span></div>
            <div className="text-sm text-gray-800">Bathrooms: <span className="font-semibold">{results.roomCountSummary.bathrooms}</span></div>
            <div className="text-sm text-gray-800">Lounges: <span className="font-semibold">{results.roomCountSummary.lounges}</span></div>
            <div className="text-sm text-gray-800">Other spaces: <span className="font-semibold">{results.roomCountSummary.others}</span></div>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-md">
            <div className="text-sm text-gray-600 mb-1">Tile Estimation</div>
            <div className="text-sm text-gray-800">Tile size: <span className="font-semibold">{results.tile.tileLengthMm} x {results.tile.tileWidthMm} mm</span></div>
            <div className="text-sm text-gray-800">Tiled area: <span className="font-semibold">{results.tile.tiledAreaSqFt.toFixed(1)} sq ft</span></div>
            <div className="text-sm text-gray-800">Tiles required: <span className="font-semibold">{results.tile.tilesRequired}</span></div>
            <div className="text-sm text-gray-800">Wastage: <span className="font-semibold">{results.tile.wastagePercent}%</span></div>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-md">
            <div className="text-sm text-gray-600 mb-1">Ceiling Parameters</div>
            <div className="text-sm text-gray-800">Type: <span className="font-semibold">{formData.ceilingConfig?.ceilingType ?? 'rcc_slab'}</span></div>
            <div className="text-sm text-gray-800">Slab thickness: <span className="font-semibold">{formData.ceilingConfig?.slabThicknessIn ?? 5} in</span></div>
            <div className="text-sm text-gray-800">Steel: <span className="font-semibold">{formData.ceilingConfig?.steelGrade ?? 'Grade-60'}</span></div>
            <div className="text-sm text-gray-800">Bar: <span className="font-semibold">{formData.ceilingConfig?.barDiameterMm ?? 12} mm @ {formData.ceilingConfig?.barSpacingIn ?? 6} in</span></div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-lg mb-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Space-wise Civil Breakdown</h2>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left text-gray-600 border-b border-gray-200">
                  <th className="py-2 pr-3">Space</th>
                  <th className="py-2 pr-3">Area (sq ft)</th>
                  <th className="py-2 pr-3">Openings (sq ft)</th>
                  <th className="py-2 pr-3">Net Plaster (sq ft)</th>
                  <th className="py-2">Footing Concrete (cu ft)</th>
                </tr>
              </thead>
              <tbody>
                {(results.spaces || []).map((space) => (
                  <tr key={space.id} className="border-b border-gray-100 text-gray-800">
                    <td className="py-2 pr-3">{space.roomType}</td>
                    <td className="py-2 pr-3">{space.areaSqFt.toFixed(1)}</td>
                    <td className="py-2 pr-3">{space.openingAreaSqFt.toFixed(1)}</td>
                    <td className="py-2 pr-3">{space.netPlasterAreaSqFt.toFixed(1)}</td>
                    <td className="py-2">{space.footingConcreteCft.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 grid md:grid-cols-3 gap-3 text-sm text-gray-800">
            <div className="rounded-lg border border-gray-200 p-3">Plaster area: <span className="font-semibold">{results.geometry.plasterAreaSqFt.toFixed(1)} sq ft</span></div>
            <div className="rounded-lg border border-gray-200 p-3">Footing concrete: <span className="font-semibold">{results.geometry.footingConcreteVolumeCft.toFixed(1)} cu ft</span></div>
            <div className="rounded-lg border border-gray-200 p-3">Circulation/Lounge area: <span className="font-semibold">{results.geometry.circulationAreaSqFt.toFixed(1)} sq ft</span></div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-lg mb-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Per-Space Cost Breakdown</h2>
          <div className="space-y-4">
            {(results.spaceCosts || []).map((space) => (
              <div key={space.id} className="rounded-lg border border-gray-200 p-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold text-gray-900">{space.title} COST</h3>
                  <span className="font-semibold text-indigo-700">Rs {space.total.toLocaleString()}</span>
                </div>
                <div className="grid md:grid-cols-2 gap-2 text-sm text-gray-700">
                  <div className="flex justify-between"><span>Bricks</span><span>Rs {space.brickCost.toLocaleString()}</span></div>
                  <div className="flex justify-between"><span>Cement</span><span>Rs {space.cementCost.toLocaleString()}</span></div>
                  <div className="flex justify-between"><span>Sand</span><span>Rs {space.sandCost.toLocaleString()}</span></div>
                  <div className="flex justify-between"><span>Aggregate</span><span>Rs {space.aggregateCost.toLocaleString()}</span></div>
                  <div className="flex justify-between"><span>Steel</span><span>Rs {space.steelCost.toLocaleString()}</span></div>
                  <div className="flex justify-between"><span>Plaster</span><span>Rs {space.plasterCost.toLocaleString()}</span></div>
                  <div className="flex justify-between"><span>Tiles</span><span>Rs {space.tileCost.toLocaleString()}</span></div>
                  <div className="flex justify-between"><span>Doors</span><span>Rs {space.doorsCost.toLocaleString()}</span></div>
                  <div className="flex justify-between"><span>Windows</span><span>Rs {space.windowsCost.toLocaleString()}</span></div>
                  <div className="flex justify-between"><span>Structural</span><span>Rs {space.structuralCost.toLocaleString()}</span></div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-lg mb-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Material Rates (Editable)</h2>
          <div className="grid md:grid-cols-2 gap-6 text-sm">
            <div className="space-y-3">
              <h3 className="font-semibold text-gray-800">Masonry</h3>
              <label className="block"><span>Brick / piece</span><input type="number" min={0} value={rates.brickPerPiece ?? 0} onChange={(e) => updateRate('brickPerPiece', e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-300" /></label>
              <label className="block"><span>Cement / bag</span><input type="number" min={0} value={rates.cementPerBag ?? 0} onChange={(e) => updateRate('cementPerBag', e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-300" /></label>
              <label className="block"><span>Sand / cft</span><input type="number" min={0} value={rates.sandPerCft ?? 0} onChange={(e) => updateRate('sandPerCft', e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-300" /></label>
              <label className="block"><span>Aggregate / cft</span><input type="number" min={0} value={rates.aggregatePerCft ?? 0} onChange={(e) => updateRate('aggregatePerCft', e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-300" /></label>
            </div>
            <div className="space-y-3">
              <h3 className="font-semibold text-gray-800">RCC</h3>
              <label className="block"><span>Steel / kg</span><input type="number" min={0} value={rates.steelPerKg ?? 0} onChange={(e) => updateRate('steelPerKg', e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-300" /></label>
              <label className="block"><span>Concrete / cft</span><input type="number" min={0} value={rates.concretePerCft ?? 0} onChange={(e) => updateRate('concretePerCft', e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-300" /></label>
              <label className="block"><span>Beam Concrete / cft</span><input type="number" min={0} value={rates.beamConcretePerCft ?? 0} onChange={(e) => updateRate('beamConcretePerCft', e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-300" /></label>
              <label className="block"><span>Column Concrete / cft</span><input type="number" min={0} value={rates.columnConcretePerCft ?? 0} onChange={(e) => updateRate('columnConcretePerCft', e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-300" /></label>
            </div>
            <div className="space-y-3">
              <h3 className="font-semibold text-gray-800">Finishing</h3>
              <label className="block"><span>Plaster / sq ft</span><input type="number" min={0} value={rates.plasterPerSqFt ?? 0} onChange={(e) => updateRate('plasterPerSqFt', e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-300" /></label>
              <label className="block"><span>Paint / sq ft</span><input type="number" min={0} value={rates.paintPerSqFt ?? 0} onChange={(e) => updateRate('paintPerSqFt', e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-300" /></label>
              <label className="block"><span>Tile / sq ft</span><input type="number" min={0} value={rates.tilePerSqFt ?? 0} onChange={(e) => updateRate('tilePerSqFt', e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-300" /></label>
              <label className="block"><span>Wood / cft</span><input type="number" min={0} value={rates.woodPerCft ?? 0} onChange={(e) => updateRate('woodPerCft', e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-300" /></label>
            </div>
            <div className="space-y-3">
              <h3 className="font-semibold text-gray-800">Openings & Waterproofing</h3>
              <label className="block"><span>Door (wood) / unit</span><input type="number" min={0} value={rates.doorWoodPerUnit ?? 0} onChange={(e) => updateRate('doorWoodPerUnit', e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-300" /></label>
              <label className="block"><span>Window (aluminum) / unit</span><input type="number" min={0} value={rates.windowAluminumPerUnit ?? 0} onChange={(e) => updateRate('windowAluminumPerUnit', e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-300" /></label>
              <label className="block"><span>Waterproof / sq ft</span><input type="number" min={0} value={rates.waterproofPerSqFt ?? 0} onChange={(e) => updateRate('waterproofPerSqFt', e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-300" /></label>
              <label className="block"><span>Gader / piece</span><input type="number" min={0} value={rates.gaderPerPiece ?? 0} onChange={(e) => updateRate('gaderPerPiece', e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-300" /></label>
            </div>
          </div>
          <div className="mt-4 rounded-lg border border-green-200 bg-green-50 p-4 flex items-center justify-between">
            <span className="font-semibold text-green-900">Live BOQ Total (Editable Rates)</span>
            <span className="text-xl font-bold text-green-900">Rs {liveTotalCost.toLocaleString()}</span>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6 mb-6">
          {/* Materials Required */}
          <div className="bg-white rounded-2xl p-6 shadow-lg">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center">
                <Truck className="w-5 h-5 text-indigo-600" />
              </div>
              <h2 className="text-xl font-bold text-gray-900">Materials Required</h2>
            </div>

            <div className="space-y-4">
              {results.materials.bricks > 0 && (
                <div className="flex items-center justify-between py-3 border-b border-gray-100">
                  <span className="text-gray-700">Bricks</span>
                  <span className="font-semibold text-gray-900">
                    {results.materials.bricks.toLocaleString()} pieces
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between py-3 border-b border-gray-100">
                <span className="text-gray-700">Cement</span>
                <span className="font-semibold text-gray-900">
                  {results.materials.cementBags} bags
                </span>
              </div>
              <div className="flex items-center justify-between py-3 border-b border-gray-100">
                <span className="text-gray-700">Masonry Volume</span>
                <span className="font-semibold text-gray-900">
                  {results.materials.masonryVolumeM3.toFixed(2)} m3
                </span>
              </div>
              <div className="flex items-center justify-between py-3 border-b border-gray-100">
                <span className="text-gray-700">Mortar</span>
                <span className="font-semibold text-gray-900">
                  {results.materials.mortarM3.toFixed(2)} m3 ({results.materials.mortarCft} cu ft)
                </span>
              </div>
              <div className="flex items-center justify-between py-3 border-b border-gray-100">
                <span className="text-gray-700">Sand</span>
                <span className="font-semibold text-gray-900">
                  {results.materials.sand} cu ft
                </span>
              </div>
              <div className="flex items-center justify-between py-3 border-b border-gray-100">
                <span className="text-gray-700">Aggregate</span>
                <span className="font-semibold text-gray-900">
                  {results.materials.aggregate} cu ft
                </span>
              </div>
              {results.materials.steel > 0 && (
                <div className="flex items-center justify-between py-3">
                  <span className="text-gray-700">Steel Reinforcement</span>
                  <span className="font-semibold text-gray-900">
                    {results.materials.steel} kg
                  </span>
                </div>
              )}
              {results.materials.woodCft > 0 && (
                <div className="flex items-center justify-between py-3 border-t border-gray-100">
                  <span className="text-gray-700">Timber/Wood</span>
                  <span className="font-semibold text-gray-900">{results.materials.woodCft} cu ft</span>
                </div>
              )}
              <div className="flex items-center justify-between py-3 border-t border-gray-100">
                <span className="text-gray-700">Plaster Finish</span>
                <span className="font-semibold text-gray-900">{results.materials.plasterAreaSqFt.toFixed(1)} sq ft</span>
              </div>
            </div>

            <div className="mt-5 rounded-lg border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-900">
              <p className="font-semibold mb-1">Wall Volume Method</p>
              <p>
                House wall gross: {results.geometry.houseWallVolumeCft.toFixed(1)} cu ft | Openings removed: {results.geometry.openingsVolumeCft.toFixed(1)} cu ft
              </p>
              <p>
                House wall net: {results.geometry.netHouseWallVolumeCft.toFixed(1)} cu ft | Boundary wall net: {results.geometry.netBoundaryWallVolumeCft.toFixed(1)} cu ft
              </p>
              <p>
                Boundary foundation concrete: {results.geometry.boundaryFoundationVolumeCft.toFixed(1)} cu ft | Net total masonry: {results.geometry.netTotalMasonryVolumeCft.toFixed(1)} cu ft
              </p>
              <p>
                Total footing concrete: {results.geometry.footingConcreteVolumeCft.toFixed(1)} cu ft | Net plaster area: {results.geometry.plasterAreaSqFt.toFixed(1)} sq ft
              </p>
              <p>
                Openings area: {results.geometry.openingsAreaSqFt.toFixed(1)} sq ft | Concrete volume: {results.geometry.concreteVolumeCft.toFixed(1)} cu ft
              </p>
            </div>
          </div>

          {/* Foundation Recommendation */}
          <div className="bg-white rounded-2xl p-6 shadow-lg">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                <Shield className="w-5 h-5 text-green-600" />
              </div>
              <h2 className="text-xl font-bold text-gray-900">Foundation Design</h2>
            </div>

            <div className="space-y-4">
              <div>
                <div className="text-sm text-gray-600 mb-1">Soil Type</div>
                <div className="font-semibold text-gray-900 text-lg">
                  {getSoilName(formData.soil)}
                </div>
              </div>
              <div>
                <div className="text-sm text-gray-600 mb-1">Recommended Foundation</div>
                <div className="font-semibold text-gray-900 text-lg">
                  {results.foundation.type}
                </div>
              </div>
              <div>
                <div className="text-sm text-gray-600 mb-1">Depth</div>
                <div className="font-semibold text-gray-900 text-lg">
                  {results.foundation.depth}
                </div>
              </div>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-sm text-blue-800">{results.foundation.description}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-lg mb-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Itemized Cost Breakdown</h2>
          <div className="grid md:grid-cols-2 gap-3 text-sm">
            <div className="flex justify-between border-b border-gray-100 py-2"><span>Bricks</span><span className="font-semibold">Rs {results.costBreakdown.brickCost.toLocaleString()}</span></div>
            <div className="flex justify-between border-b border-gray-100 py-2"><span>Cement</span><span className="font-semibold">Rs {results.costBreakdown.cementCost.toLocaleString()}</span></div>
            <div className="flex justify-between border-b border-gray-100 py-2"><span>Sand</span><span className="font-semibold">Rs {results.costBreakdown.sandCost.toLocaleString()}</span></div>
            <div className="flex justify-between border-b border-gray-100 py-2"><span>Aggregate</span><span className="font-semibold">Rs {results.costBreakdown.aggregateCost.toLocaleString()}</span></div>
            <div className="flex justify-between border-b border-gray-100 py-2"><span>Steel</span><span className="font-semibold">Rs {results.costBreakdown.steelCost.toLocaleString()}</span></div>
            <div className="flex justify-between border-b border-gray-100 py-2"><span>Tiles</span><span className="font-semibold">Rs {results.costBreakdown.tileCost.toLocaleString()}</span></div>
            <div className="flex justify-between border-b border-gray-100 py-2"><span>Doors/Gates</span><span className="font-semibold">Rs {results.costBreakdown.doorsCost.toLocaleString()}</span></div>
            <div className="flex justify-between border-b border-gray-100 py-2"><span>Windows</span><span className="font-semibold">Rs {results.costBreakdown.windowsCost.toLocaleString()}</span></div>
            <div className="flex justify-between border-b border-gray-100 py-2"><span>Wood</span><span className="font-semibold">Rs {results.costBreakdown.woodCost.toLocaleString()}</span></div>
            <div className="flex justify-between border-b border-gray-100 py-2"><span>Plaster</span><span className="font-semibold">Rs {results.costBreakdown.plasterCost.toLocaleString()}</span></div>
            <div className="flex justify-between border-b border-gray-100 py-2"><span>Structural</span><span className="font-semibold">Rs {results.costBreakdown.structuralCost.toLocaleString()}</span></div>
            <div className="flex justify-between border-b border-gray-100 py-2"><span>Labor</span><span className="font-semibold">Rs {results.costBreakdown.laborCost.toLocaleString()}</span></div>
          </div>

          <div className="mt-4 rounded-lg bg-indigo-50 border border-indigo-200 p-4 space-y-2 text-sm">
            <div className="flex justify-between items-center"><span className="font-semibold text-indigo-900">Material-wise Total</span><span className="text-lg font-bold text-indigo-900">Rs {results.costBreakdown.total.toLocaleString()}</span></div>
            <div className="flex justify-between items-center"><span className="font-semibold text-indigo-900">Space-wise Total</span><span className="text-lg font-bold text-indigo-900">Rs {spaceWiseTotal.toLocaleString()}</span></div>
            <div className="flex justify-between items-center"><span className="font-semibold text-indigo-900">Boundary Wall Cost</span><span className="text-lg font-bold text-indigo-900">Rs {results.boundaryWallCost.toLocaleString()}</span></div>
            <div className="flex justify-between items-center"><span className="font-semibold text-indigo-900">Lounge Cost</span><span className="text-lg font-bold text-indigo-900">Rs {results.loungeCost.toLocaleString()}</span></div>
            <div className="flex justify-between items-center border-t border-indigo-200 pt-2"><span className="font-semibold text-indigo-900">Final Grand Total</span><span className="text-xl font-bold text-indigo-900">Rs {grandTotal.toLocaleString()}</span></div>
          </div>
        </div>

        {/* Construction Steps */}
        <div className="bg-white rounded-2xl p-6 shadow-lg mb-6">
          <button
            onClick={() => setExpandedSteps(!expandedSteps)}
            className="w-full flex items-center justify-between mb-4"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                <Hammer className="w-5 h-5 text-orange-600" />
              </div>
              <h2 className="text-xl font-bold text-gray-900">Step-by-Step Construction Guide</h2>
            </div>
            {expandedSteps ? (
              <ChevronUp className="w-6 h-6 text-gray-400" />
            ) : (
              <ChevronDown className="w-6 h-6 text-gray-400" />
            )}
          </button>

          {expandedSteps && (
            <div className="space-y-3">
              {(results.constructionSteps || []).map((step, index) => (
                <div
                  key={index}
                  className="flex items-start gap-4 p-4 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors"
                >
                  <div className="w-8 h-8 bg-indigo-600 text-white rounded-full flex items-center justify-center font-semibold flex-shrink-0">
                    {index + 1}
                  </div>
                  <div className="flex-1">
                    <p className="text-gray-900">{step}</p>
                  </div>
                  <CheckCircle2 className="w-5 h-5 text-gray-300 flex-shrink-0 mt-1" />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Resilience Tips */}
        <div className="bg-white rounded-2xl p-6 shadow-lg mb-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
              <Shield className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">Disaster Resilience Recommendations</h2>
              <p className="text-sm text-gray-600">
                Critical safety measures for your selected hazards
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {Object.entries(results.resilienceTips || {}).map(([category, tips]) => (
              <div key={category} className="border border-gray-200 rounded-lg overflow-hidden">
                <button
                  onClick={() => toggleTip(category)}
                  className="w-full flex items-center justify-between p-4 bg-gray-50 hover:bg-gray-100 transition-colors"
                >
                  <h3 className="font-semibold text-gray-900">{category}</h3>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-600">{tips.length} tips</span>
                    {expandedTips.includes(category) ? (
                      <ChevronUp className="w-5 h-5 text-gray-400" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-400" />
                    )}
                  </div>
                </button>
                {expandedTips.includes(category) && (
                  <div className="p-4 bg-white">
                    <ul className="space-y-2">
                      {(tips || []).map((tip, index) => (
                        <li key={index} className="flex items-start gap-3">
                          <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                          <span className="text-gray-700">{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-center gap-4">
          <Link
            to="/planner"
            className="px-6 py-3 rounded-lg border-2 border-indigo-600 text-indigo-600 hover:bg-indigo-50 transition-colors font-semibold"
          >
            Plan Another Project
          </Link>
          <Link
            to="/"
            className="px-6 py-3 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors font-semibold"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </div>
    </ModuleBackground>
  );
}
