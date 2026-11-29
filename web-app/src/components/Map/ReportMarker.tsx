import { formatTimestamp } from '../../utils/helpers';
import { COLORS } from '../../utils/constants';
import type { Report } from '../../types';

interface ReportMarkerProps {
  report: Report;
}

export function ReportMarker({ report }: ReportMarkerProps) {
  const getTypeIcon = (type: Report['type']) => {
    switch (type) {
      case 'pothole':
        return '🕳️';
      case 'garbage':
        return '🗑️';
      case 'jam':
        return '🚗';
    }
  };

  const getTypeColor = (type: Report['type']) => {
    switch (type) {
      case 'pothole':
        return 'bg-red-100 text-red-800';
      case 'garbage':
        return 'bg-yellow-100 text-yellow-800';
      case 'jam':
        return 'bg-orange-100 text-orange-800';
    }
  };

  const getStatusBadge = (status: Report['status'], confirmations: number) => {
    if (status === 'verified') {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">
          ✓ Verified ({confirmations})
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-800">
        Unverified ({confirmations})
      </span>
    );
  };

  return (
    <div className="p-3 hover:bg-gray-50 transition-colors cursor-pointer">
      <div className="flex items-start space-x-3">
        <div className={`flex-shrink-0 text-2xl ${getTypeColor(report.type)} w-10 h-10 rounded-full flex items-center justify-center`}>
          {getTypeIcon(report.type)}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-1">
            <span className="text-sm font-semibold text-gray-900 capitalize">
              {report.type}
            </span>
            {getStatusBadge(report.status, report.confirmations)}
          </div>

          {report.ward && (
            <p className="text-xs text-gray-500 mb-1">
              📍 {report.ward}
            </p>
          )}

          <p className="text-xs text-gray-400">
            {formatTimestamp(report.timestamp)}
          </p>
        </div>
      </div>
    </div>
  );
}
