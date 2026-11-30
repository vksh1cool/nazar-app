import { useState } from 'react';
import { useMapStore } from '../../store/mapStore';
import { useUserStore } from '../../store/userStore';
import { locationService } from '../../services/location.service';
import { generateId } from '../../utils/helpers';
import { POINTS } from '../../utils/constants';
import type { ReportType } from '../../types';

interface ReportModalProps {
  onClose: () => void;
}

export function ReportModal({ onClose }: ReportModalProps) {
  const [step, setStep] = useState<'type' | 'capture' | 'submit'>('type');
  const [selectedType, setSelectedType] = useState<ReportType | null>(null);
  const [image, setImage] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);

  const { addReport } = useMapStore();
  const { addPoints, user } = useUserStore();

  const selectType = (type: ReportType) => {
    setSelectedType(type);
    setStep('capture');
  };

  const handleCapture = async () => {
    try {
      // Open camera (simplified - in production use actual camera API)
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.capture = 'environment';

      input.onchange = (e) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (event) => {
            setImage(event.target?.result as string);
            setStep('submit');
          };
          reader.readAsDataURL(file);
        }
      };

      input.click();
    } catch (error) {
      console.error('Camera error:', error);
      alert('Failed to access camera');
    }
  };

  const handleSubmit = async () => {
    if (!selectedType || !image) return;

    setLoading(true);

    try {
      // Get current location
      const location = await locationService.getCurrentLocation({ highAccuracy: true, withAddress: true });

      // Create report
      addReport({
        type: selectedType,
        location,
        imageUrl: image, // In production, upload to S3
        imageHash: generateId(), // In production, calculate actual hash
        description,
        status: 'unverified',
        reportedBy: user?.id || 'anonymous',
      });

      // Add points
      addPoints(POINTS.reportSubmitted);

      alert(`${selectedType.charAt(0).toUpperCase() + selectedType.slice(1)} reported! +${POINTS.reportSubmitted} points`);
      onClose();
    } catch (error) {
      console.error('Submit error:', error);
      alert('Failed to submit report. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:p-0">
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
          onClick={onClose}
        ></div>

        {/* Modal */}
        <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full">
          {/* Header */}
          <div className="bg-primary-600 px-6 py-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">
                {step === 'type' && 'Report an Issue'}
                {step === 'capture' && `Report ${selectedType}`}
                {step === 'submit' && 'Review Report'}
              </h3>
              <button
                onClick={onClose}
                className="text-white hover:text-gray-200 transition-colors"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="px-6 py-4">
            {step === 'type' && (
              <div className="grid grid-cols-3 gap-4">
                <button
                  onClick={() => selectType('pothole')}
                  className="flex flex-col items-center justify-center p-6 bg-red-50 hover:bg-red-100 rounded-lg transition-colors border-2 border-red-200 hover:border-red-400"
                >
                  <span className="text-4xl mb-2">🕳️</span>
                  <span className="font-semibold text-gray-800">Pothole</span>
                </button>

                <button
                  onClick={() => selectType('garbage')}
                  className="flex flex-col items-center justify-center p-6 bg-yellow-50 hover:bg-yellow-100 rounded-lg transition-colors border-2 border-yellow-200 hover:border-yellow-400"
                >
                  <span className="text-4xl mb-2">🗑️</span>
                  <span className="font-semibold text-gray-800">Garbage</span>
                </button>

                <button
                  onClick={() => selectType('jam')}
                  className="flex flex-col items-center justify-center p-6 bg-orange-50 hover:bg-orange-100 rounded-lg transition-colors border-2 border-orange-200 hover:border-orange-400"
                >
                  <span className="text-4xl mb-2">🚗</span>
                  <span className="font-semibold text-gray-800">Traffic Jam</span>
                </button>
              </div>
            )}

            {step === 'capture' && (
              <div className="text-center py-8">
                <div className="text-6xl mb-4">📷</div>
                <h4 className="text-lg font-semibold text-gray-800 mb-2">
                  Take a Photo
                </h4>
                <p className="text-gray-600 mb-6">
                  Take a clear photo of the {selectedType}
                </p>
                <button
                  onClick={handleCapture}
                  className="bg-primary-600 hover:bg-primary-700 text-white px-6 py-3 rounded-lg font-semibold transition-colors"
                >
                  Open Camera
                </button>
              </div>
            )}

            {step === 'submit' && image && (
              <div className="space-y-4">
                <div>
                  <img
                    src={image}
                    alt="Report preview"
                    className="w-full h-48 object-cover rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Description (Optional)
                  </label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="Add any additional details..."
                  />
                </div>

                <div className="bg-gray-50 p-3 rounded-lg text-sm text-gray-600">
                  <p className="flex items-center">
                    <span className="mr-2">📍</span>
                    Location will be captured automatically
                  </p>
                  <p className="flex items-center mt-1">
                    <span className="mr-2">⭐</span>
                    You'll earn {POINTS.reportSubmitted} points
                  </p>
                </div>

                <button
                  onClick={handleSubmit}
                  disabled={loading}
                  className="w-full bg-primary-600 hover:bg-primary-700 disabled:bg-gray-400 text-white px-6 py-3 rounded-lg font-semibold transition-colors"
                >
                  {loading ? (
                    <span className="flex items-center justify-center">
                      <span className="spinner w-5 h-5 mr-2"></span>
                      Submitting...
                    </span>
                  ) : (
                    'Submit Report'
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
