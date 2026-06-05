import { Link } from "react-router";
import { MapPin, Package, Shield, GraduationCap, Building2, AlertCircle } from "lucide-react";
import { mockHubs } from '@/config/materialHubCatalog'

export function HomePage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="bg-gradient-to-br from-emerald-600 via-emerald-500 to-blue-600 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24">
          <div className="text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center space-x-2 bg-white/20 backdrop-blur-sm px-4 py-2 rounded-full mb-6">
              <Shield className="h-5 w-5" />
              <span className="text-sm">Pakistan Disaster Reconstruction Support Platform</span>
            </div>
            
            <h1 className="text-4xl md:text-6xl font-bold mb-6">
              National Material Hub Digital Portal
            </h1>
            
            <p className="text-xl md:text-2xl text-emerald-50 mb-8">
              Facilitating disaster preparedness, community resilience, and transparent 
              material distribution across Pakistan
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                to="/locations"
                className="px-8 py-4 bg-white text-emerald-600 rounded-lg hover:shadow-xl transition-all text-lg font-semibold"
              >
                View Hub Locations
              </Link>
              <Link
                to="/inventory"
                className="px-8 py-4 bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-all text-lg font-semibold"
              >
                Check Live Inventory
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Key Stats */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <Building2 className="h-10 w-10 text-emerald-600" />
              <span className="text-3xl font-bold text-gray-900">{mockHubs.length}</span>
            </div>
            <p className="text-sm text-gray-600">Active Material Hubs</p>
          </div>
          
          <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-100 md:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <MapPin className="h-10 w-10 text-blue-600" />
              <span className="text-3xl font-bold text-gray-900">3</span>
            </div>
            <p className="text-sm text-gray-600">Strategic hub regions (Gilgit, Muzaffargarh, Sukkur)</p>
          </div>
          
          <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <Shield className="h-10 w-10 text-orange-600" />
              <span className="text-3xl font-bold text-gray-900">24/7</span>
            </div>
            <p className="text-sm text-gray-600">Emergency Response Ready</p>
          </div>
        </div>
      </section>

      {/* Hub network CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-gradient-to-br from-slate-50 via-emerald-50/80 to-sky-50 rounded-2xl border border-emerald-100 p-8 md:p-12 text-center">
          <h2 className="text-3xl font-bold text-gray-900 mb-4">National Hub Network Map</h2>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto mb-8">
            View all three material hubs on an interactive Pakistan map with hub imagery, materials, and guidance
            from S3 — no placeholder utilization dashboards.
          </p>
          <Link
            to="/locations"
            className="inline-flex items-center justify-center min-h-[44px] px-8 py-3 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 transition-colors shadow-md"
          >
            Open interactive map
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="bg-gray-50 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">What We Offer</h2>
            <p className="text-lg text-gray-600">Comprehensive disaster management and community support</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-white rounded-xl p-8 shadow-md hover:shadow-xl transition-shadow">
              <div className="bg-emerald-100 w-14 h-14 rounded-lg flex items-center justify-center mb-6">
                <Package className="h-7 w-7 text-emerald-600" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">Live Inventory Tracking</h3>
              <p className="text-gray-600 mb-4">
                Real-time visibility into material stocks across all hubs with automatic alerts 
                when inventory falls below safety thresholds.
              </p>
              <Link to="/inventory" className="text-emerald-600 hover:text-emerald-700 font-semibold">
                View Inventory →
              </Link>
            </div>

            <div className="bg-white rounded-xl p-8 shadow-md hover:shadow-xl transition-shadow">
              <div className="bg-blue-100 w-14 h-14 rounded-lg flex items-center justify-center mb-6">
                <GraduationCap className="h-7 w-7 text-blue-600" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">Training & Certification</h3>
              <p className="text-gray-600 mb-4">
                Professional training programs on disaster-resilient construction techniques, 
                including bamboo frame installation and EPS panel fitting.
              </p>
              <Link to="/training" className="text-blue-600 hover:text-blue-700 font-semibold">
                Explore Training →
              </Link>
            </div>

            <div className="bg-white rounded-xl p-8 shadow-md hover:shadow-xl transition-shadow">
              <div className="bg-purple-100 w-14 h-14 rounded-lg flex items-center justify-center mb-6">
                <MapPin className="h-7 w-7 text-purple-600" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">Strategic Hub Locations</h3>
              <p className="text-gray-600 mb-4">
                Material hubs strategically positioned in Gilgit, Muzaffargarh, and Sukkur to 
                ensure rapid response to disasters across regions.
              </p>
              <Link to="/locations" className="text-purple-600 hover:text-purple-700 font-semibold">
                View Map →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-gradient-to-br from-emerald-600 to-blue-600 rounded-2xl p-8 md:p-12 text-white">
          <div className="flex flex-col md:flex-row items-center justify-between">
            <div className="mb-6 md:mb-0 md:pr-8">
              <h2 className="text-3xl font-bold mb-4">Need Disaster Relief Materials?</h2>
              <p className="text-emerald-50 text-lg">
                PDMAs can submit requests through our digital issuance workflow for fast-tracked approval and dispatch.
              </p>
            </div>
            <div className="flex-shrink-0">
              <Link
                to="/inventory"
                className="px-8 py-4 bg-white text-emerald-600 rounded-lg hover:shadow-xl transition-all text-lg font-semibold inline-block"
              >
                View Live Inventory
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Alert Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-6">
          <div className="flex items-start space-x-4">
            <AlertCircle className="h-6 w-6 text-amber-600 flex-shrink-0 mt-1" />
            <div>
              <h3 className="font-bold text-amber-900 mb-2">Transparency Notice</h3>
              <p className="text-sm text-amber-800">
                All data on this portal is updated in real-time to ensure maximum transparency 
                and accountability. Stock levels below 75% trigger automatic alerts to NDMA headquarters 
                for replenishment as per the Issuance SOP.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
