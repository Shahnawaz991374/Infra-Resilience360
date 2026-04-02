import { GraduationCap, Image as ImageIcon } from "lucide-react";

export function TrainingPortal() {
  const assetBase = import.meta.env.BASE_URL;
  const guidanceBase = `${assetBase}Guidance%20images/`;

  const guidanceItems = [
    { title: 'Bamboo Installation Guide', type: 'Image Guidance', thumbnail: `${guidanceBase}Bamboo%20Installation%20Guide.png` },
    { title: 'Wooden Stick Chick Mat Application', type: 'Image Guidance', thumbnail: `${guidanceBase}Wooden%20Stick%20Chick%20Mat%20Application.png` },
    { title: 'Polythene Sheet Usage', type: 'Image Guidance', thumbnail: `${guidanceBase}Polythene%20Sheet%20Installation%20Guide.png` },
    { title: 'Cotton Rope Tying Methods', type: 'Image Guidance', thumbnail: `${guidanceBase}Disaster-Resilient%20Rope%20Tying%20Methods.png` },
    { title: 'Steel Girder Placement', type: 'Image Guidance', thumbnail: `${guidanceBase}Steel%20Girder%20Placement%20Guide.png` },
    { title: 'CGI Sheet Roofing', type: 'Image Guidance', thumbnail: `${guidanceBase}CGI%20Sheet%20Roofing.png` },
    { title: 'Wooden Plank Assembly', type: 'Image Guidance', thumbnail: `${guidanceBase}Durable%20Wooden%20Plank%20Assembly%20Guide.png` },
    { title: 'EPS Panel Fitting', type: 'Image Guidance', thumbnail: `${guidanceBase}EPS%20Panel%20Fitting%20Guide.png` },
    { title: 'Pallet Handling and Storage', type: 'Image Guidance', thumbnail: `${guidanceBase}Pallet%20Handling%20and%20Storage.png` },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Header */}
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">Material Hub Guidance</h1>
        <p className="text-xl text-gray-600">
          Image-based guidance resources based on current Material Hub inventory data
        </p>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
        <div className="bg-gradient-to-br from-emerald-600 to-emerald-700 rounded-xl p-6 text-white shadow-lg">
          <GraduationCap className="h-10 w-10 mb-3 opacity-80" />
          <div className="text-3xl font-bold mb-2">3</div>
          <div className="text-emerald-100">Active Hubs</div>
        </div>

        <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl p-6 text-white shadow-lg">
          <ImageIcon className="h-10 w-10 mb-3 opacity-80" />
          <div className="text-3xl font-bold mb-2">{guidanceItems.length}</div>
          <div className="text-blue-100">Guidance Items</div>
        </div>

        <div className="bg-gradient-to-br from-purple-600 to-purple-700 rounded-xl p-6 text-white shadow-lg">
          <ImageIcon className="h-10 w-10 mb-3 opacity-80" />
          <div className="text-3xl font-bold mb-2">{guidanceItems.length}</div>
          <div className="text-purple-100">Guidance Images</div>
        </div>
      </div>

      {/* Guidance Section */}
      <div className="bg-gradient-to-br from-emerald-50 to-blue-50 rounded-2xl p-8 mb-12 border border-gray-200">
        <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center">
          <ImageIcon className="h-7 w-7 mr-3 text-emerald-600" />
          Guidance Library
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {guidanceItems.map((item, idx) => (
            <div key={idx} className="bg-white rounded-xl p-6 shadow-md hover:shadow-xl transition-shadow cursor-pointer">
              <div className="relative rounded-lg h-32 overflow-hidden mb-4">
                <img
                  src={item.thumbnail}
                  alt={item.title}
                  className="h-full w-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
                <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                  <ImageIcon className="h-12 w-12 text-white" />
                </div>
              </div>
              <h3 className="font-bold text-gray-900 mb-2">{item.title}</h3>
              <div className="flex items-center justify-between text-sm text-gray-600">
                <span className="flex items-center">
                  <ImageIcon className="h-4 w-4 mr-1" />
                  {item.type}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
