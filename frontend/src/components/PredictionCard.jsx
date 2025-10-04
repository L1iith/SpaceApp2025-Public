import React from 'react'
import { CheckCircle, XCircle, Clock, Target } from 'lucide-react'

const PredictionCard = ({ prediction, koiData }) => {
  const isConfirmed = prediction.prediction === 'CONFIRMED'
  
  return (
    <div className="space-y-16">
      {/* Main Result */}
      <div className={`apple-card ${
        isConfirmed 
          ? 'border-green-200' 
          : 'border-red-200'
      }`}>
        <div className="flex items-center justify-between mb-16">
          <div className="flex items-center space-x-8">
            {isConfirmed ? (
              <CheckCircle className="w-16 h-16 text-green-600" />
            ) : (
              <XCircle className="w-16 h-16 text-red-600" />
            )}
            <div>
              <h2 className="apple-heading nasa-text">
                {koiData?.koi_id || 'Unknown KOI'}
              </h2>
              <p className="apple-text text-nasa-gray-600 font-semibold">
                Kepler Object of Interest
              </p>
            </div>
          </div>
          
          <div className="text-right">
            <p className="apple-text text-nasa-gray-600 font-semibold">Classification</p>
            <p className={`apple-subheading ${
              isConfirmed ? 'text-green-600' : 'text-red-600'
            }`}>
              {prediction.prediction}
            </p>
          </div>
        </div>

        <div className={`p-16 rounded-3xl ${
          isConfirmed ? 'bg-green-50' : 'bg-red-50'
        }`}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-8xl font-bold nasa-text">
                {(prediction.confidence * 100).toFixed(1)}%
              </p>
              <p className="apple-text text-nasa-gray-600 font-semibold">
                Confidence Level: {prediction.confidence_level}
              </p>
            </div>
            
            <div className="text-right">
              <div className="flex items-center space-x-4 apple-text font-semibold">
                <Target className="w-6 h-6" />
                <span className={isConfirmed ? 'text-green-700' : 'text-red-700'}>
                  {isConfirmed ? 'Exoplanet Detected' : 'False Positive'}
                </span>
              </div>
              <div className="flex items-center space-x-4 apple-text mt-6 text-nasa-gray-600">
                <Clock className="w-6 h-6" />
                <span>Analyzed now</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 gap-12">
        <div className="metric-display">
          <p className="text-nasa-gray-500 apple-text font-semibold mb-4">Period</p>
          <p className="nasa-text text-4xl font-bold">
            {koiData?.koi_period?.toFixed(2) || 'N/A'} days
          </p>
        </div>
        <div className="metric-display">
          <p className="text-nasa-gray-500 apple-text font-semibold mb-4">Depth</p>
          <p className="nasa-text text-4xl font-bold">
            {koiData?.koi_depth?.toFixed(1) || 'N/A'} ppm
          </p>
        </div>
        <div className="metric-display">
          <p className="text-nasa-gray-500 apple-text font-semibold mb-4">SNR</p>
          <p className="nasa-text text-4xl font-bold">
            {koiData?.koi_model_snr?.toFixed(1) || 'N/A'}
          </p>
        </div>
        <div className="metric-display">
          <p className="text-nasa-gray-500 apple-text font-semibold mb-4">Duration</p>
          <p className="nasa-text text-4xl font-bold">
            {koiData?.koi_duration?.toFixed(1) || 'N/A'} hrs
          </p>
        </div>
      </div>
    </div>
  )
}

export default PredictionCard