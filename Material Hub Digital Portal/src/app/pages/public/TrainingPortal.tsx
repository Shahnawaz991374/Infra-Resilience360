import { GraduationCap, Clock, PlayCircle } from "lucide-react";

export function TrainingPortal() {
  const assetBase = import.meta.env.BASE_URL;

  const videos = [
    { title: 'Bamboo Installation Guide', duration: '15 min', views: 1234, thumbnail: `${assetBase}assets/materials/bamboo.jpg` },
    { title: 'Wooden Stick Chick Mat Application', duration: '12 min', views: 987, thumbnail: `${assetBase}assets/materials/wooden-stick-chick-mat.jpg` },
    { title: 'Polythene Sheet Usage', duration: '10 min', views: 1543, thumbnail: `${assetBase}assets/materials/polythene-sheet.jpg` },
    { title: 'Cotton Rope Tying Methods', duration: '9 min', views: 876, thumbnail: `${assetBase}assets/materials/cotton-rope.jpg` },
    { title: 'Steel Girder Placement', duration: '18 min', views: 1102, thumbnail: `${assetBase}assets/materials/steel-girder.jpg` },
    { title: 'CGI Sheet Roofing', duration: '20 min', views: 2341, thumbnail: `${assetBase}assets/materials/cgi-sheet.jpg` },
    { title: 'Wooden Plank Assembly', duration: '14 min', views: 765, thumbnail: `${assetBase}assets/materials/wooden-plank.jpg` },
    { title: 'EPS Panel Fitting', duration: '16 min', views: 1320, thumbnail: `${assetBase}assets/materials/eps-panel.jpg` },
    { title: 'Pallet Handling and Storage', duration: '11 min', views: 642, thumbnail: `${assetBase}assets/materials/pallet.jpg` },
  ];

  const totalViews = videos.reduce((sum, video) => sum + video.views, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Header */}
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">Material Hub Video Tutorials</h1>
        <p className="text-xl text-gray-600">
          Video-only learning resources based on current Material Hub inventory data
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
          <PlayCircle className="h-10 w-10 mb-3 opacity-80" />
          <div className="text-3xl font-bold mb-2">{videos.length}</div>
          <div className="text-blue-100">Video Tutorials</div>
        </div>

        <div className="bg-gradient-to-br from-purple-600 to-purple-700 rounded-xl p-6 text-white shadow-lg">
          <Clock className="h-10 w-10 mb-3 opacity-80" />
          <div className="text-3xl font-bold mb-2">{totalViews.toLocaleString()}</div>
          <div className="text-purple-100">Total Views</div>
        </div>
      </div>

      {/* Video Tutorials Section */}
      <div className="bg-gradient-to-br from-emerald-50 to-blue-50 rounded-2xl p-8 mb-12 border border-gray-200">
        <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center">
          <PlayCircle className="h-7 w-7 mr-3 text-emerald-600" />
          Video Tutorials Library
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {videos.map((video, idx) => (
            <div key={idx} className="bg-white rounded-xl p-6 shadow-md hover:shadow-xl transition-shadow cursor-pointer">
              <div className="relative rounded-lg h-32 overflow-hidden mb-4">
                <img
                  src={video.thumbnail}
                  alt={video.title}
                  className="h-full w-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
                <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                  <PlayCircle className="h-12 w-12 text-white" />
                </div>
              </div>
              <h3 className="font-bold text-gray-900 mb-2">{video.title}</h3>
              <div className="flex items-center justify-between text-sm text-gray-600">
                <span className="flex items-center">
                  <Clock className="h-4 w-4 mr-1" />
                  {video.duration}
                </span>
                <span>{video.views.toLocaleString()} views</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
