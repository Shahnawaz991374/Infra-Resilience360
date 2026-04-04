import { disasters } from '../data/disasters';
import { DisasterCard } from '../components/DisasterCard';
import { ShieldAlert } from 'lucide-react';
import PortalBackground from '../components/PortalBackground';

export default function Dashboard() {
  return (
    <PortalBackground>
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="flex justify-center mb-4">
            <div className="bg-blue-600 w-20 h-20 rounded-2xl flex items-center justify-center shadow-lg">
              <ShieldAlert className="w-10 h-10 text-white" />
            </div>
          </div>
          <h1 className="text-gray-900 mb-3">Disaster Dashboard</h1>
          <p className="text-gray-600 max-w-2xl mx-auto">
            Comprehensive disaster information and safety guidance for Pakistan. 
            Select a disaster type to learn about preparedness, response, and recovery measures.
          </p>
        </div>

        {/* Disaster Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {disasters.map((disaster) => (
            <DisasterCard
              key={disaster.id}
              id={disaster.id}
              name={disaster.name}
              icon={disaster.icon}
              color={disaster.color}
            />
          ))}
        </div>

        {/* Footer Note */}
        <div className="mt-12 text-center">
          <p className="text-gray-500 text-sm">
            Stay informed. Stay prepared. Stay safe.
          </p>
        </div>
      </div>
    </div>
    </PortalBackground>
  );
}
