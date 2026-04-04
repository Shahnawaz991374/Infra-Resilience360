import { disasters } from '../data/disasters';
import { DisasterCard } from '../components/DisasterCard';
import { ShieldAlert } from 'lucide-react';
import PortalBackground from '../components/PortalBackground';

export default function Dashboard() {
  return (
    <PortalBackground>
    <div className="min-h-screen">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-14">
        {/* Header */}
        <div className="mb-12 text-center lg:mb-14">
          <div className="mb-5 flex justify-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 shadow-xl shadow-blue-300/40">
              <ShieldAlert className="w-10 h-10 text-white" />
            </div>
          </div>
          <h1 className="mb-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">Disaster Dashboard</h1>
          <p className="mx-auto max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Comprehensive disaster information and safety guidance for Pakistan. 
            Select a disaster type to learn about preparedness, response, and recovery measures.
          </p>
        </div>

        {/* Disaster Grid */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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
        <div className="mt-12 text-center lg:mt-14">
          <p className="text-sm font-medium tracking-wide text-slate-500">
            Stay informed. Stay prepared. Stay safe.
          </p>
        </div>
      </div>
    </div>
    </PortalBackground>
  );
}
