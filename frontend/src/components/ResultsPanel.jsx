import React from 'react'
import { CheckCircle, XCircle, AlertTriangle, Info } from 'lucide-react'
import PredictionCard from './PredictionCard'
import ConfidenceMeter from './ConfidenceMeter'
import ModelBreakdown from './ModelBreakdown'

const ResultsPanel = ({ prediction, koiData }) => {
  if (!prediction) return null

  const getPredictionIcon = () => {
    if (prediction.prediction === 'CONFIRMED') {
      return <CheckCircle className="w-6 h-6 text-green-400" />
    } else {
      return <XCircle className="w-6 h-6 text-red-400" />
    }
  }

  const getPredictionColor = () => {
    return prediction.prediction === 'CONFIRMED' ? 'green' : 'red'
  }

  return (
    <div className="space-y-6">
      {/* Main Prediction Card */}
      <PredictionCard 
        prediction={prediction}
        koiData={koiData}
      />

      {/* Confidence Meter */}
      <ConfidenceMeter 
        confidence={prediction.confidence}
        confidenceLevel={prediction.confidence_level}
      />

      {/* Model Breakdown */}
      <ModelBreakdown 
        models={prediction.models}
      />

      {/* Planet Properties */}
      {prediction.planet_properties && (
        <div className="card">
          <h3 className="text-lg font-semibold mb-6 flex items-center space-x-2">
            <Info className="w-5 h-5 nasa-text" />
            <span className="nasa-text">Planet Properties</span>
          </h3>
          
          <div className="grid grid-cols-2 gap-4">
            {prediction.planet_properties.radius_earth && (
              <div className="metric-card">
                <p className="text-nasa-gray-500 text-sm font-medium">Radius</p>
                <p className="nasa-text text-xl font-bold">
                  {prediction.planet_properties.radius_earth.toFixed(2)} R⊕
                </p>
              </div>
            )}
            
            {prediction.planet_properties.period_days && (
              <div className="metric-card">
                <p className="text-nasa-gray-500 text-sm font-medium">Period</p>
                <p className="nasa-text text-xl font-bold">
                  {prediction.planet_properties.period_days.toFixed(2)} days
                </p>
              </div>
            )}
            
            {prediction.planet_properties.temperature_k && (
              <div className="metric-card">
                <p className="text-nasa-gray-500 text-sm font-medium">Temperature</p>
                <p className="nasa-text text-xl font-bold">
                  {prediction.planet_properties.temperature_k.toFixed(0)} K
                </p>
              </div>
            )}
            
            {prediction.planet_properties.orbital_distance_au && (
              <div className="metric-card">
                <p className="text-nasa-gray-500 text-sm font-medium">Distance</p>
                <p className="nasa-text text-xl font-bold">
                  {prediction.planet_properties.orbital_distance_au.toFixed(3)} AU
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Risk Assessment */}
      <div className="card">
        <h3 className="text-lg font-semibold mb-6 flex items-center space-x-2">
          <AlertTriangle className="w-5 h-5 nasa-accent" />
          <span className="nasa-text">Risk Assessment</span>
        </h3>
        
        <div className={`p-6 rounded-xl border-2 ${
          prediction.risk_assessment === 'LOW' 
            ? 'bg-green-50 border-green-200'
            : prediction.risk_assessment === 'MEDIUM'
            ? 'bg-yellow-50 border-yellow-200'
            : 'bg-red-50 border-red-200'
        }`}>
          <p className={`font-bold text-xl mb-3 ${
            prediction.risk_assessment === 'LOW' 
              ? 'text-green-700'
              : prediction.risk_assessment === 'MEDIUM'
              ? 'text-yellow-700'
              : 'text-red-700'
          }`}>
            {prediction.risk_assessment} RISK
          </p>
          <p className={`text-sm ${
            prediction.risk_assessment === 'LOW' 
              ? 'text-green-600'
              : prediction.risk_assessment === 'MEDIUM'
              ? 'text-yellow-600'
              : 'text-red-600'
          }`}>
            {prediction.risk_assessment === 'LOW' && 
              "High confidence in classification. Minimal chance of misclassification."}
            {prediction.risk_assessment === 'MEDIUM' && 
              "Moderate confidence. Consider additional validation."}
            {prediction.risk_assessment === 'HIGH' && 
              "Low confidence. Requires manual review and additional observations."}
          </p>
        </div>
      </div>
    </div>
  )
}

export default ResultsPanel