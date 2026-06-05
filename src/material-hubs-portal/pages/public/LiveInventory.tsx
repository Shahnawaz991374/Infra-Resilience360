import { useState } from "react";
import { Package, TrendingDown, AlertCircle, Building2 } from "lucide-react";
import { mockHubs, mockInventory } from '@/config/materialHubCatalog'

export function LiveInventory() {
  const [selectedHub, setSelectedHub] = useState<string>("all");

  const filteredInventory = selectedHub === "all" 
    ? mockInventory 
    : mockInventory.filter(inv => inv.hubId === selectedHub);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Header */}
      <div className="mh-page-header-glass text-center mb-12">
        <h1 className="text-4xl font-bold mb-4">Live Inventory Dashboard</h1>
        <p className="text-xl">
          Real-time material stock levels across all hubs
        </p>
      </div>

      {/* Hub Filter */}
      <div className="mh-inventory-filter rounded-xl p-6 mb-8">
        <label className="text-sm font-semibold mb-3 block">
          Filter by Hub
        </label>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => setSelectedHub("all")}
            className={`px-6 py-3 rounded-lg font-semibold transition-all ${
              selectedHub === "all"
                ? "mh-filter-btn--active shadow-md"
                : "mh-filter-btn--inactive"
            }`}
          >
            All Hubs
          </button>
          {mockHubs.map((hub) => (
            <button
              key={hub.id}
              onClick={() => setSelectedHub(hub.id)}
              className={`px-6 py-3 rounded-lg font-semibold transition-all ${
                selectedHub === hub.id
                  ? "mh-filter-btn--active shadow-md"
                  : "mh-filter-btn--inactive"
              }`}
            >
              {hub.location}
            </button>
          ))}
        </div>
      </div>

      {/* Inventory Cards */}
      <div className="space-y-8">
        {filteredInventory.map((hubInventory) => (
          <div key={hubInventory.hubId} className="mh-inventory-table-card rounded-xl overflow-hidden">
            {/* Hub Header */}
            <div className="mh-inventory-hub-head-wrap p-6 text-white">
              <div className="mh-inventory-hub-head flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <Building2 className="h-8 w-8" />
                  <div>
                    <h2 className="text-2xl font-bold">{hubInventory.hubName}</h2>
                    <p className="text-emerald-100 text-sm">
                      Last Updated: {new Date(hubInventory.lastUpdated).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                      })}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-3xl font-bold">
                    {Math.round(
                      hubInventory.materials.reduce((sum, m) => sum + m.percentageRemaining, 0) / 
                      hubInventory.materials.length
                    )}%
                  </div>
                  <div className="text-emerald-100 text-sm">Avg Stock</div>
                </div>
              </div>
            </div>

            {/* Inventory Table */}
            <div className="overflow-x-auto">
              <table className="mh-inventory-table w-full">
                <thead className="border-b border-white/10">
                  <tr>
                    <th className="px-6 py-4 text-left text-sm font-semibold">Material</th>
                    <th className="px-6 py-4 text-right text-sm font-semibold">Opening</th>
                    <th className="px-6 py-4 text-right text-sm font-semibold">Received</th>
                    <th className="px-6 py-4 text-right text-sm font-semibold">Issued</th>
                    <th className="px-6 py-4 text-right text-sm font-semibold">Closing</th>
                    <th className="px-6 py-4 text-right text-sm font-semibold">Damaged</th>
                    <th className="px-6 py-4 text-right text-sm font-semibold">% Remaining</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {hubInventory.materials.map((material) => (
                    <tr key={material.id} className="transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center space-x-3">
                          <Package className="h-5 w-5 text-gray-400" />
                          <div>
                            <div className="font-semibold">{material.name}</div>
                            <div className="text-sm text-gray-400">{material.unit}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        {material.opening.toLocaleString()}
                      </td>
                      <td className="px-6 py-4 text-right text-emerald-400 font-semibold">
                        +{material.received.toLocaleString()}
                      </td>
                      <td className="px-6 py-4 text-right text-blue-400 font-semibold">
                        -{material.issued.toLocaleString()}
                      </td>
                      <td className="px-6 py-4 text-right font-bold">
                        {material.closing.toLocaleString()}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className={`font-semibold ${
                          material.damaged > 100 ? 'text-red-400' : 
                          material.damaged > 50 ? 'text-amber-400' : 
                          'text-gray-400'
                        }`}>
                          {material.damaged.toLocaleString()}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end space-x-3">
                          <div className="w-24 bg-gray-600 rounded-full h-2">
                            <div 
                              className={`h-2 rounded-full transition-all ${
                                material.percentageRemaining >= 75 ? 'bg-green-500' :
                                material.percentageRemaining >= 50 ? 'bg-yellow-500' :
                                'bg-red-500'
                              }`}
                              style={{ width: `${material.percentageRemaining}%` }}
                            />
                          </div>
                          <span className={`font-bold text-sm ${
                            material.percentageRemaining >= 75 ? 'text-green-400' :
                            material.percentageRemaining >= 50 ? 'text-yellow-400' :
                            'text-red-400'
                          }`}>
                            {material.percentageRemaining}%
                          </span>
                          {material.percentageRemaining < 75 && (
                            <AlertCircle className="h-5 w-5 text-amber-400" />
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Alerts */}
            {hubInventory.materials.some(m => m.percentageRemaining < 75) && (
              <div className="mh-inventory-alert p-4">
                <div className="flex items-start space-x-3">
                  <AlertCircle className="h-5 w-5 text-amber-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold mh-inventory-alert-title">Stock Alert</p>
                    <p className="text-sm">
                      {hubInventory.materials.filter(m => m.percentageRemaining < 75).length} material(s) 
                      below 75% threshold. Automatic replenishment alert sent to NDMA HQ.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mt-12">
        <div className="mh-stat-card mh-stat-card--green rounded-xl p-6">
          <Package className="h-10 w-10 mb-3 opacity-80" />
          <div className="mh-stat-number text-3xl mb-2">
            {mockInventory.reduce((sum, hub) => sum + hub.materials.length, 0)}
          </div>
          <div>Total Material Types</div>
        </div>

        <div className="mh-stat-card mh-stat-card--blue rounded-xl p-6">
          <TrendingDown className="h-10 w-10 mb-3 opacity-80" />
          <div className="mh-stat-number text-3xl mb-2">
            {mockInventory.reduce((sum, hub) => 
              sum + hub.materials.reduce((s, m) => s + m.issued, 0), 0
            ).toLocaleString()}
          </div>
          <div>Total Items Issued</div>
        </div>

        <div className="mh-stat-card mh-stat-card--purple rounded-xl p-6">
          <AlertCircle className="h-10 w-10 mb-3 opacity-80" />
          <div className="mh-stat-number text-3xl mb-2">
            {mockInventory.reduce((sum, hub) => 
              sum + hub.materials.reduce((s, m) => s + m.damaged, 0), 0
            ).toLocaleString()}
          </div>
          <div>Total Damaged Items</div>
        </div>

        <div className="mh-stat-card mh-stat-card--orange rounded-xl p-6">
          <Building2 className="h-10 w-10 mb-3 opacity-80" />
          <div className="mh-stat-number text-3xl mb-2">{mockHubs.length}</div>
          <div>Active Hubs</div>
        </div>
      </div>

      {/* Info Section */}
      <div className="mt-12 mh-inventory-info rounded-xl p-6">
        <div className="flex items-start space-x-4">
          <Package className="h-6 w-6 text-blue-400 flex-shrink-0 mt-1" />
          <div>
            <h3 className="font-bold mb-2">How to Read This Data</h3>
            <ul className="text-sm space-y-1">
              <li>• <strong>Opening:</strong> Stock at the beginning of the period</li>
              <li>• <strong>Received:</strong> New materials added to inventory</li>
              <li>• <strong>Issued:</strong> Materials distributed to disaster-affected areas</li>
              <li>• <strong>Closing:</strong> Current available stock</li>
              <li>• <strong>Damaged:</strong> Materials requiring replacement</li>
              <li>• <strong>% Remaining:</strong> Current stock as percentage of optimal level (75% threshold)</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
