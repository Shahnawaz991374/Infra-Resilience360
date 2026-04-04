import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowLeft, ArrowRight, MapPin, Home, AlertTriangle, CheckCircle2 } from 'lucide-react';
import LocationInput from '../components/LocationInput';
import ConstructionForm from '../components/ConstructionForm';
import HazardSelector from '../components/HazardSelector';
import { ConstructionInput } from '../utils/calculator';
import ModuleBackground from '../components/ModuleBackground';

export default function Planner() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState<Partial<ConstructionInput>>({
    location: { country: '', province: '', district: '' },
    constructionType: '',
    rooms: 1,
    roomSize: { length: 10, width: 12 },
    soil: '',
    hazards: [],
  });

  const totalSteps = 3;

  const updateFormData = (data: Partial<ConstructionInput>) => {
    setFormData({ ...formData, ...data });
  };

  const handleNext = () => {
    if (step < totalSteps) {
      setStep(step + 1);
    } else {
      // Navigate to results page with data
      navigate('/results', { state: formData });
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    } else {
      navigate('/');
    }
  };

  const isStepValid = () => {
    if (step === 1) {
      return formData.location?.country && formData.location?.province;
    }
    if (step === 2) {
      return formData.constructionType && formData.soil && formData.rooms && formData.rooms > 0;
    }
    if (step === 3) {
      return formData.hazards && formData.hazards.length > 0;
    }
    return false;
  };

  return (
    <ModuleBackground>
    <div className="min-h-screen">
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={handleBack}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            {step === 1 ? 'Back to Home' : 'Previous Step'}
          </button>

          <h1 className="text-3xl font-bold text-gray-900 mb-2">Construction Planner</h1>
          <p className="text-gray-600">Complete the steps below to get your construction plan</p>
        </div>

        {/* Progress Steps */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            {[1, 2, 3].map((stepNum) => (
              <div key={stepNum} className="flex items-center flex-1">
                <div className="flex items-center gap-3 flex-1">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold transition-all ${
                      stepNum < step
                        ? 'bg-green-500 text-white'
                        : stepNum === step
                        ? 'bg-indigo-600 text-white'
                        : 'bg-gray-200 text-gray-500'
                    }`}
                  >
                    {stepNum < step ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : stepNum === 1 ? (
                      <MapPin className="w-5 h-5" />
                    ) : stepNum === 2 ? (
                      <Home className="w-5 h-5" />
                    ) : (
                      <AlertTriangle className="w-5 h-5" />
                    )}
                  </div>
                  <div className="hidden md:block">
                    <div className="text-sm font-semibold text-gray-900">
                      {stepNum === 1 ? 'Location' : stepNum === 2 ? 'Construction' : 'Hazards'}
                    </div>
                  </div>
                </div>
                {stepNum < 3 && (
                  <div
                    className={`h-1 flex-1 mx-2 rounded ${
                      stepNum < step ? 'bg-green-500' : 'bg-gray-200'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Step Content */}
        <div className="bg-white rounded-2xl shadow-lg p-6 md:p-8 mb-6">
          {step === 1 && (
            <LocationInput
              data={formData.location || { country: '', province: '', district: '' }}
              onChange={(location) => updateFormData({ location })}
            />
          )}

          {step === 2 && (
            <ConstructionForm
              data={{
                constructionType: formData.constructionType || '',
                rooms: formData.rooms || 1,
                roomSize: formData.roomSize || { length: 10, width: 12 },
                soil: formData.soil || '',
              }}
              onChange={updateFormData}
            />
          )}

          {step === 3 && (
            <HazardSelector
              selected={formData.hazards || []}
              onChange={(hazards) => updateFormData({ hazards })}
            />
          )}
        </div>

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between">
          <button
            onClick={handleBack}
            className="flex items-center gap-2 px-6 py-3 rounded-lg border-2 border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors font-semibold"
          >
            <ArrowLeft className="w-5 h-5" />
            Back
          </button>

          <button
            onClick={handleNext}
            disabled={!isStepValid()}
            className="flex items-center gap-2 px-6 py-3 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors font-semibold"
          >
            {step === totalSteps ? 'Calculate Plan' : 'Next Step'}
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>

        {/* Step Counter */}
        <div className="text-center mt-6 text-sm text-gray-500">
          Step {step} of {totalSteps}
        </div>
      </div>
    </div>
    </ModuleBackground>
  );
}
