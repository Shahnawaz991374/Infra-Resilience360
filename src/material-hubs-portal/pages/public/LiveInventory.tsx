import { useState } from "react";
import { Package, Building2 } from "lucide-react";
import { mockHubs, mockInventory } from '@/config/materialHubCatalog'
import { formatMaterialStockQuantity } from '@/config/materialHubStockQuantities'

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
          Material stock levels across all hubs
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
                  <div className="text-3xl font-bold">100%</div>
                  <div className="text-emerald-100 text-sm">Stock Available</div>
                </div>
              </div>
            </div>

            {/* Inventory Table */}
            <div className="overflow-x-auto">
              <table className="mh-inventory-table w-full">
                <thead className="border-b border-white/10">
                  <tr>
                    <th className="px-6 py-4 text-left text-sm font-semibold">Material</th>
                    <th className="px-6 py-4 text-right text-sm font-semibold">Quantity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {hubInventory.materials.map((material) => (
                    <tr key={material.id} className="transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center space-x-3">
                          <Package className="h-5 w-5 text-gray-400" />
                          <div className="font-semibold">{material.name}</div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right font-bold">
                        {formatMaterialStockQuantity(material, hubInventory.hubId)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-12">
        <div className="mh-stat-card mh-stat-card--green rounded-xl p-6">
          <Package className="h-10 w-10 mb-3 opacity-80" />
          <div className="mh-stat-number text-3xl mb-2">
            {mockInventory.reduce((sum, hub) => sum + hub.materials.length, 0)}
          </div>
          <div>Total Material Types</div>
        </div>

        <div className="mh-stat-card mh-stat-card--orange rounded-xl p-6">
          <Building2 className="h-10 w-10 mb-3 opacity-80" />
          <div className="mh-stat-number text-3xl mb-2">{mockHubs.length}</div>
          <div>Active Hubs</div>
        </div>
      </div>
    </div>
  );
}
