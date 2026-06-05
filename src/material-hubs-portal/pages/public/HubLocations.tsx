import { useMemo, useState } from 'react'
import { MapPin } from 'lucide-react'
import { mockHubs, mockInventory } from '@/config/materialHubCatalog'
import { MaterialHubDetailsPanel } from '../../components/MaterialHubDetailsPanel'
import { MaterialHubPakistanMap } from '../../components/MaterialHubPakistanMap'

export function HubLocations() {
  const [selectedHubId, setSelectedHubId] = useState(mockHubs[0]?.id ?? '')
  const [panelOpen, setPanelOpen] = useState(false)

  const selectedHub = useMemo(
    () => mockHubs.find((h) => h.id === selectedHubId) ?? mockHubs[0],
    [selectedHubId],
  )

  const selectedInventory = useMemo(
    () => mockInventory.find((inv) => inv.hubId === selectedHub?.id),
    [selectedHub?.id],
  )

  const selectHub = (hubId: string) => {
    setSelectedHubId(hubId)
    setPanelOpen(true)
  }

  if (!selectedHub) {
    return null
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="text-center mb-10">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">Material Hub Network</h1>
        <p className="text-xl text-gray-600 max-w-3xl mx-auto">
          Explore Pakistan&apos;s national material hub locations — where supplies are staged and dispatched for
          disaster reconstruction.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-lg overflow-hidden mb-6">
        <div className="px-4 sm:px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-emerald-50 to-sky-50">
          <p className="text-sm font-semibold text-gray-700 mb-3">Select hub</p>
          <div className="flex flex-wrap gap-2 sm:gap-3" role="tablist" aria-label="Material hub locations">
            {mockHubs.map((hub) => (
              <button
                key={hub.id}
                type="button"
                role="tab"
                aria-selected={selectedHubId === hub.id}
                onClick={() => selectHub(hub.id)}
                className={`min-h-[44px] px-5 py-2.5 rounded-lg font-semibold text-sm sm:text-base transition-all ${
                  selectedHubId === hub.id
                    ? 'bg-emerald-600 text-white shadow-md ring-2 ring-emerald-300'
                    : 'bg-white text-gray-700 border border-gray-200 hover:border-emerald-300 hover:text-emerald-700'
                }`}
              >
                {hub.location}
              </button>
            ))}
          </div>
        </div>

        <div className="mh-locations-layout">
          <div className="mh-locations-map-col">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100">
              <MapPin className="h-5 w-5 text-emerald-600 shrink-0" aria-hidden />
              <span className="text-sm font-medium text-gray-700">National logistics map</span>
            </div>
            <MaterialHubPakistanMap
              hubs={mockHubs}
              selectedHubId={selectedHubId}
              onSelectHub={selectHub}
              onOpenDetails={(id) => {
                selectHub(id)
              }}
            />
          </div>

          <div className="mh-locations-panel-col hidden lg:block">
            <MaterialHubDetailsPanel hub={selectedHub} inventory={selectedInventory} variant="sidebar" />
          </div>
        </div>

        {panelOpen ? (
          <div className="mh-locations-sheet lg:hidden" role="dialog" aria-modal="true">
            <button
              type="button"
              className="mh-locations-sheet__backdrop"
              aria-label="Close hub details"
              onClick={() => setPanelOpen(false)}
            />
            <MaterialHubDetailsPanel
              hub={selectedHub}
              inventory={selectedInventory}
              variant="sheet"
              onClose={() => setPanelOpen(false)}
            />
          </div>
        ) : null}

        {!panelOpen ? (
          <div className="lg:hidden px-4 py-3 border-t border-gray-100">
            <button
              type="button"
              className="w-full min-h-[44px] rounded-lg bg-emerald-600 text-white font-semibold"
              onClick={() => setPanelOpen(true)}
            >
              View {selectedHub.location} hub details
            </button>
          </div>
        ) : null}
      </div>

      <p className="text-center text-sm text-gray-500 max-w-2xl mx-auto">
        Tap a hub marker or use the selector above to zoom to a location and open operational details, materials, and
        guidance resources served from NDMA S3 storage.
      </p>
    </div>
  )
}
