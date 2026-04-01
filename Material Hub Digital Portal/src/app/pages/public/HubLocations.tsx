import { useEffect, useMemo, useState } from "react";
import { MapPin, Package, TrendingUp, AlertCircle } from "lucide-react";
import { GeoJSON, MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import { useLiveHubData } from "../../hooks/useLiveHubData";
import type { FeatureCollection, Geometry } from "geojson";
import pakistanAdm1GeoJsonUrl from "../../../data/pakistan-adm1.geojson?url";

import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

const PAKISTAN_GEOJSON_URL = pakistanAdm1GeoJsonUrl;
const PAKISTAN_CENTER: [number, number] = [30.3753, 69.3451];
const PAKISTAN_BOUNDS: L.LatLngBoundsExpression = [
  [23.5, 60.5],
  [37.5, 77.5],
];

const HUB_COVERAGE_BY_LOCATION: Record<string, string[]> = {
  gilgit: ['Gupis', 'Yasin', 'Darel', 'Tangir', 'Ghizer'],
  muzaffargarh: ['Muzaffargarh City', 'Kot Addu', 'Alipur', 'Jatoi'],
  sukkur: ['Sukkur City', 'Rohri', 'Pano Aqil', 'New Sukkur'],
};

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');

function getCoverageAreas(location: string, district: string) {
  const locationKey = normalize(location);
  const preset = Object.keys(HUB_COVERAGE_BY_LOCATION).find((key) => locationKey.includes(key));
  if (preset) {
    return HUB_COVERAGE_BY_LOCATION[preset];
  }

  return [location, district, 'Nearby Tehsils', 'Rural Belt'];
}

L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

function PakistanViewportController({ boundary }: { boundary: FeatureCollection<Geometry> | null }) {
  const map = useMap();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      map.invalidateSize();

      let targetBounds = L.latLngBounds(PAKISTAN_BOUNDS);

      if (boundary) {
        try {
          const geoBounds = L.geoJSON(boundary as never).getBounds();
          if (geoBounds.isValid()) {
            targetBounds = geoBounds;
          }
        } catch {
          // Ignore boundary parsing errors and use static Pakistan bounds.
        }
      }

      map.fitBounds(targetBounds, {
        padding: [20, 20],
        maxZoom: 6,
        animate: true,
        duration: 0.8,
      });
    }, 200);

    return () => {
      window.clearTimeout(timer);
    };
  }, [boundary, map]);

  return null;
}

export function HubLocations() {
  const { hubs, inventory, isLoading, error } = useLiveHubData();
  const totalCapacity = hubs.reduce((sum, hub) => sum + hub.capacity, 0);
  const [selectedHubId, setSelectedHubId] = useState<string>("");
  const [pakistanBoundary, setPakistanBoundary] = useState<FeatureCollection<Geometry> | null>(null);

  const selectedHub = useMemo(() => {
    if (hubs.length === 0) {
      return null;
    }
    if (!selectedHubId) {
      return hubs[0];
    }
    return hubs.find((hub) => hub.id === selectedHubId) ?? hubs[0];
  }, [hubs, selectedHubId]);

  useEffect(() => {
    let cancelled = false;

    const loadBoundary = async () => {
      try {
        const response = await fetch(PAKISTAN_GEOJSON_URL);
        if (!response.ok) {
          return;
        }
        const geoJson = (await response.json()) as FeatureCollection<Geometry>;
        if (!cancelled) {
          setPakistanBoundary(geoJson);
        }
      } catch {
        // Keep map operational even if boundary overlay cannot be fetched.
      }
    };

    void loadBoundary();

    return () => {
      cancelled = true;
    };
  }, []);

  if (isLoading) {
    return <div className="max-w-7xl mx-auto px-4 py-10 text-gray-600">Loading hub locations...</div>;
  }

  if (error) {
    return <div className="max-w-7xl mx-auto px-4 py-10 text-red-600">{error}</div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Header */}
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">Material Hub Locations</h1>
        <p className="text-xl text-gray-600">
          Strategic hubs positioned across Pakistan for rapid disaster response
        </p>
      </div>

      {/* Interactive Global Map */}
      <div className="bg-gradient-to-br from-emerald-50 to-blue-50 rounded-2xl p-5 sm:p-8 mb-12 border-2 border-gray-200">
        <div className="flex items-center justify-center mb-4">
          <MapPin className="h-10 w-10 text-emerald-600" />
        </div>
        <h3 className="text-2xl font-bold text-gray-900 text-center mb-3">Interactive Global Hub Map</h3>
        <p className="text-center text-gray-600 max-w-3xl mx-auto mb-6">
          Risk-map style geographic base with zoom controls, country highlighting, and clickable hub locations.
        </p>

        <div className="relative rounded-xl border border-gray-200 bg-white shadow-sm w-full h-full min-h-[500px] overflow-hidden">
          <MapContainer
            center={PAKISTAN_CENTER}
            zoom={5}
            minZoom={3}
            maxZoom={9}
            scrollWheelZoom
            className="w-full h-full min-h-[500px]"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            <PakistanViewportController boundary={pakistanBoundary} />

            {pakistanBoundary && (
              <GeoJSON
                data={pakistanBoundary}
                style={{
                  color: "#14532d",
                  weight: 2,
                  fillColor: "#16a34a",
                  fillOpacity: 0.28,
                }}
              />
            )}

            {hubs.map((hub) => (
              <Marker
                key={hub.id}
                position={[hub.latitude, hub.longitude]}
                eventHandlers={{
                  click: () => setSelectedHubId(hub.id),
                }}
              >
                <Popup>
                  <div className="text-sm">
                    <div className="font-semibold">{hub.name}</div>
                    <div>{hub.location}, {hub.district}</div>
                    <div className="text-xs mt-1">{hub.latitude.toFixed(4)}°N, {hub.longitude.toFixed(4)}°E</div>
                    <div className="text-xs mt-1">Stock: {hub.stockPercentage}% | Damage: {hub.damagePercentage}%</div>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>

          {selectedHub && (
            <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:max-w-sm bg-white/95 backdrop-blur-sm rounded-lg border border-emerald-200 shadow-lg p-4">
              <p className="text-xs font-semibold tracking-wide text-emerald-700 uppercase mb-1">Hub Details</p>
              <h4 className="text-base font-bold text-gray-900">{selectedHub.name}</h4>
              <p className="text-sm text-gray-600 mb-2">{selectedHub.location}, {selectedHub.district}</p>
              <p className="text-xs text-gray-700 mb-1">
                Coordinates: {selectedHub.latitude.toFixed(4)}°N, {selectedHub.longitude.toFixed(4)}°E
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs text-gray-700">
                <div className="bg-emerald-50 rounded px-2 py-1">Stock: {selectedHub.stockPercentage}%</div>
                <div className="bg-amber-50 rounded px-2 py-1">Damage: {selectedHub.damagePercentage}%</div>
                <div className="bg-blue-50 rounded px-2 py-1">Capacity: {selectedHub.capacity}</div>
                <div className="bg-slate-100 rounded px-2 py-1">Status: {selectedHub.status}</div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Hub Details */}
      <div className="space-y-6">
        {hubs.map((hub) => {
          const hubInventory = inventory.find((item) => item.hubId === hub.id);
          const activeMaterialTypes = hubInventory?.materials.length ?? 0;
          const coverageAreas = getCoverageAreas(hub.location, hub.district);

          return (
          <div key={hub.id} className="bg-white rounded-xl shadow-md border border-gray-200 overflow-hidden hover:shadow-xl transition-shadow">
            <div className="grid grid-cols-1 lg:grid-cols-3">
              {/* Main Info */}
              <div className="lg:col-span-2 p-8">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900 mb-2">{hub.name}</h2>
                    <p className="text-gray-600 flex items-center">
                      <MapPin className="h-4 w-4 mr-2" />
                      {hub.location}, {hub.district}
                    </p>
                  </div>
                  <div className={`px-4 py-2 rounded-lg text-sm font-semibold ${
                    hub.status === 'ready' ? 'bg-green-100 text-green-700' :
                    hub.status === 'moderate' ? 'bg-yellow-100 text-yellow-700' :
                    'bg-red-100 text-red-700'
                  }`}>
                    {hub.status === 'ready' ? '🟢 Fully Ready' :
                     hub.status === 'moderate' ? '🟡 Moderate' :
                     '🔴 Critical'}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
                  <div>
                    <div className="flex items-center text-sm text-gray-600 mb-2">
                      <Package className="h-4 w-4 mr-2" />
                      Stock Level
                    </div>
                    <div className="flex items-end space-x-2">
                      <span className="text-3xl font-bold text-gray-900">{hub.stockPercentage}%</span>
                      {hub.stockPercentage < 75 && (
                        <span className="text-sm text-amber-600 font-semibold mb-1">
                          ⚠️ Below threshold
                        </span>
                      )}
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-3 mt-3">
                      <div 
                        className={`h-3 rounded-full transition-all ${
                          hub.stockPercentage >= 75 ? 'bg-green-500' :
                          hub.stockPercentage >= 50 ? 'bg-yellow-500' :
                          'bg-red-500'
                        }`}
                        style={{ width: `${hub.stockPercentage}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center text-sm text-gray-600 mb-2">
                      <AlertCircle className="h-4 w-4 mr-2" />
                      Damage Rate
                    </div>
                    <div className="flex items-end space-x-2">
                      <span className="text-3xl font-bold text-gray-900">{hub.damagePercentage}%</span>
                      {hub.damagePercentage > 10 && (
                        <span className="text-sm text-red-600 font-semibold mb-1">
                          ⚠️ High damage
                        </span>
                      )}
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-3 mt-3">
                      <div 
                        className="h-3 rounded-full bg-red-500 transition-all"
                        style={{ width: `${hub.damagePercentage}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-6 border-t border-gray-200">
                  <h3 className="font-semibold text-gray-900 mb-3">Coverage Area</h3>
                  <div className="flex flex-wrap gap-2">
                    {coverageAreas.map((area) => (
                      <span key={area} className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-sm">
                        {area}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Stats Sidebar */}
              <div className="bg-gray-50 p-8 border-l border-gray-200">
                <h3 className="font-bold text-gray-900 mb-6">Quick Stats</h3>
                
                <div className="space-y-4">
                  <div className="bg-white rounded-lg p-4 shadow-sm">
                    <div className="text-sm text-gray-600 mb-1">Reconstruction Capacity</div>
                    <div className="text-2xl font-bold text-gray-900">{hub.capacity}</div>
                    <div className="text-xs text-gray-500">homes</div>
                  </div>

                  <div className="bg-white rounded-lg p-4 shadow-sm">
                    <div className="text-sm text-gray-600 mb-1">Response Readiness</div>
                    <div className="text-2xl font-bold text-gray-900">
                      {hub.status === 'ready' ? '24/7' : hub.status === 'moderate' ? '16/7' : '8/5'}
                    </div>
                    <div className="text-xs text-gray-500">operational</div>
                  </div>

                  <div className="bg-white rounded-lg p-4 shadow-sm">
                    <div className="text-sm text-gray-600 mb-1">Active Materials</div>
                    <div className="text-2xl font-bold text-gray-900">{activeMaterialTypes}</div>
                    <div className="text-xs text-gray-500">types</div>
                  </div>
                </div>

                <div className="mt-6 pt-6 border-t border-gray-200">
                  <a 
                    href={`https://maps.google.com/?q=${hub.latitude},${hub.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center space-x-2 w-full px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors text-sm"
                  >
                    <MapPin className="h-4 w-4" />
                    <span>Open in Maps</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
          );
        })}
      </div>

      {/* Impact Areas Section */}
      <div className="mt-12 bg-gradient-to-br from-emerald-600 to-blue-600 rounded-2xl p-8 text-white">
        <h2 className="text-2xl font-bold mb-4">Strategic Impact</h2>
        <p className="text-emerald-50 mb-6">
          Our material hubs are strategically positioned to provide rapid response capabilities 
          across multiple provinces, ensuring that disaster-affected communities receive timely support.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white/10 backdrop-blur-sm rounded-lg p-6">
            <div className="text-3xl font-bold mb-2">{totalCapacity}</div>
            <div className="text-emerald-50">Total Homes Capacity</div>
          </div>
          <div className="bg-white/10 backdrop-blur-sm rounded-lg p-6">
            <div className="text-3xl font-bold mb-2">3</div>
            <div className="text-emerald-50">Provinces Covered</div>
          </div>
          <div className="bg-white/10 backdrop-blur-sm rounded-lg p-6">
            <div className="text-3xl font-bold mb-2">24/7</div>
            <div className="text-emerald-50">Emergency Response</div>
          </div>
        </div>
      </div>
    </div>
  );
}
