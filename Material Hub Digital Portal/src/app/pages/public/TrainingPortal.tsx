import { useEffect, useRef, useState, type TouchEvent } from "react";
import { ChevronLeft, ChevronRight, Expand, GraduationCap, Image as ImageIcon, X } from "lucide-react";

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

  useEffect(() => {
    // Preload guidance assets so thumbnails open faster on slower mobile networks.
    guidanceItems.forEach((item) => {
      const img = new Image();
      img.src = item.thumbnail;
    });
  }, []);

  const [selectedImageIndex, setSelectedImageIndex] = useState<number | null>(null);
  const selectedImage = selectedImageIndex !== null ? guidanceItems[selectedImageIndex] : null;
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const showPreviousImage = () => {
    setSelectedImageIndex((current) => {
      if (current === null) return current;
      return current === 0 ? guidanceItems.length - 1 : current - 1;
    });
  };

  const showNextImage = () => {
    setSelectedImageIndex((current) => {
      if (current === null) return current;
      return current === guidanceItems.length - 1 ? 0 : current + 1;
    });
  };

  const handleSwipeStart = (event: TouchEvent<HTMLDivElement>) => {
    const point = event.touches[0];
    swipeStartRef.current = { x: point.clientX, y: point.clientY };
  };

  const handleSwipeEnd = (event: TouchEvent<HTMLDivElement>) => {
    if (!swipeStartRef.current) return;

    const endPoint = event.changedTouches[0];
    const deltaX = endPoint.clientX - swipeStartRef.current.x;
    const deltaY = endPoint.clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;

    const swipeThreshold = 48;
    if (Math.abs(deltaX) < swipeThreshold || Math.abs(deltaX) < Math.abs(deltaY)) return;

    if (deltaX < 0) {
      showNextImage();
    } else {
      showPreviousImage();
    }
  };

  useEffect(() => {
    if (selectedImageIndex === null) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedImageIndex(null);
      }
      if (event.key === "ArrowLeft") {
        showPreviousImage();
      }
      if (event.key === "ArrowRight") {
        showNextImage();
      }
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [selectedImageIndex]);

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
            <button
              key={idx}
              type="button"
              onClick={() => setSelectedImageIndex(idx)}
              className="w-full text-left bg-white rounded-xl p-6 shadow-md hover:shadow-xl transition-all hover:-translate-y-0.5 cursor-pointer"
            >
              <div className="relative rounded-lg h-32 overflow-hidden mb-4">
                <img
                  src={item.thumbnail}
                  alt={item.title}
                  className="h-full w-full object-cover"
                  loading="eager"
                  decoding="sync"
                />
                <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                  <Expand className="h-10 w-10 text-white drop-shadow-md" />
                </div>
              </div>
              <h3 className="font-bold text-gray-900 mb-2">{item.title}</h3>
              <div className="flex items-center justify-between text-sm text-gray-600">
                <span className="flex items-center">
                  <ImageIcon className="h-4 w-4 mr-1" />
                  {item.type}
                </span>
                <span className="text-emerald-600 font-semibold">Open</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {selectedImage && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm px-4 py-6 md:p-10 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label={selectedImage.title}
          onClick={() => setSelectedImageIndex(null)}
        >
          <div
            className="w-full max-w-5xl rounded-2xl overflow-hidden shadow-2xl border border-white/30 bg-white"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 md:px-6 py-4 bg-gradient-to-r from-emerald-600 to-blue-600 text-white">
              <div>
                <p className="text-xs uppercase tracking-wider text-emerald-100">Guidance Preview</p>
                <h3 className="text-lg md:text-xl font-bold leading-tight">{selectedImage.title}</h3>
                <p className="text-xs text-emerald-100 mt-1">
                  {selectedImageIndex + 1} / {guidanceItems.length}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={showPreviousImage}
                  className="inline-flex items-center justify-center h-10 w-10 rounded-lg bg-white/20 hover:bg-white/30 transition-colors"
                  aria-label="View previous image"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={showNextImage}
                  className="inline-flex items-center justify-center h-10 w-10 rounded-lg bg-white/20 hover:bg-white/30 transition-colors"
                  aria-label="View next image"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedImageIndex(null)}
                  className="inline-flex items-center justify-center h-10 w-10 rounded-lg bg-white/20 hover:bg-white/30 transition-colors"
                  aria-label="Close image preview"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="bg-slate-100 p-4 md:p-6">
              <div
                className="relative rounded-xl overflow-hidden border border-slate-200 bg-white"
                onTouchStart={handleSwipeStart}
                onTouchEnd={handleSwipeEnd}
              >
                <button
                  type="button"
                  onClick={showPreviousImage}
                  className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex items-center justify-center h-10 w-10 rounded-full bg-slate-900/50 hover:bg-slate-900/70 text-white transition-colors"
                  aria-label="View previous image"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <img
                  src={selectedImage.thumbnail}
                  alt={selectedImage.title}
                  className="w-full max-h-[75vh] object-contain"
                  loading="eager"
                  decoding="sync"
                />
                <button
                  type="button"
                  onClick={showNextImage}
                  className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center justify-center h-10 w-10 rounded-full bg-slate-900/50 hover:bg-slate-900/70 text-white transition-colors"
                  aria-label="View next image"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
