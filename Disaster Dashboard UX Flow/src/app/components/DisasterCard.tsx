import { Link } from 'react-router';
import * as LucideIcons from 'lucide-react';

interface DisasterCardProps {
  id: string;
  name: string;
  icon: string;
  color: string;
}

export function DisasterCard({ id, name, icon, color }: DisasterCardProps) {
  // Get the icon component dynamically
  const IconComponent = (LucideIcons as any)[
    icon.split('-').map((word, index) => 
      index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : 
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join('')
  ] || LucideIcons.AlertTriangle;

  return (
    <Link 
      to={`/disaster/${id}`}
      className="block group"
    >
      <div className="bg-white rounded-xl shadow-md hover:shadow-xl transition-all duration-300 p-6 h-full border border-gray-100 hover:border-gray-200 hover:-translate-y-1">
        <div className={`${color} w-16 h-16 rounded-lg flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300`}>
          <IconComponent className="w-8 h-8 text-white" />
        </div>
        <h3 className="text-gray-900">{name}</h3>
      </div>
    </Link>
  );
}
