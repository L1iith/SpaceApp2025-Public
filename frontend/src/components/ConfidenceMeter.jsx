import React from 'react'
import { TrendingUp, Shield, AlertTriangle } from 'lucide-react'

const ConfidenceMeter = ({ confidence, confidenceLevel }) => {
  const percentage = confidence * 100
  
  const getConfidenceColor = () => {
    if (confidenceLevel === 'HIGH') return 'green'
    if (confidenceLevel === 'MEDIUM') return 'yellow'
    return 'red'
  }

  const getConfidenceIcon = () => {
    if (confidenceLevel === 'HIGH') return <Shield className="w-5 h-5 text-green-400" />
    if (confidenceLevel === 'MEDIUM') return <TrendingUp className="w-5 h-5 text-yellow-400" />
    return <AlertTriangle className="w-5 h-5 text-red-400" />
  }

  const colorClass = getConfidenceColor()

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold flex items-center space-x-2">
          {getConfidenceIcon()}
          <span>Confidence Score</span>
        </h3>
        <span className={`text-${colorClass}-400 font-bold text-lg`}>
          {percentage.toFixed(1)}%
        </span>
      </div>

      {/* Confidence Bar */}
      <div className="relative">
        <div className="w-full bg-slate-700 rounded-full h-3">
          <div 
            className={`bg-${colorClass}-500 h-3 rounded-full transition-all duration-1000 ease-out`}
            style={{ width: `${percentage}%` }}
          ></div>
        </div>
        
        {/* Threshold markers */}
        <div className="flex justify-between text-xs text-slate-400 mt-2">
          <span>0%</span>
          <span className="text-red-400">Low</span>
          <span className="text-yellow-400">Medium</span>
          <span className="text-green-400">High</span>
          <span>100%</span>
        </div>
      </div>

      {/* Confidence Level Description */}
      <div className={`mt-4 p-3 rounded-lg bg-${colorClass}-500/20 border border-${colorClass}-500/30`}>
        <p className={`text-${colorClass}-300 font-medium`}>
          {confidenceLevel} CONFIDENCE
        </p>
        <p className={`text-${colorClass}-200 text-sm mt-1`}>
          {confidenceLevel === 'HIGH' && 
            'Both models strongly agree on the classification.'}
          {confidenceLevel === 'MEDIUM' && 
            'Models show reasonable agreement with some uncertainty.'}
          {confidenceLevel === 'LOW' && 
            'Models disagree or show high uncertainty. Manual review recommended.'}
        </p>
      </div>

      {/* Confidence Breakdown */}
      <div className="mt-4 grid grid-cols-3 gap-3 text-center text-xs">
        <div className={`p-2 rounded ${percentage >= 85 ? 'bg-green-500/20' : 'bg-slate-700/50'}`}>
          <p className="text-slate-400">Excellent</p>
          <p className="font-medium">≥85%</p>
        </div>
        <div className={`p-2 rounded ${percentage >= 65 && percentage < 85 ? 'bg-yellow-500/20' : 'bg-slate-700/50'}`}>
          <p className="text-slate-400">Good</p>
          <p className="font-medium">65-84%</p>
        </div>
        <div className={`p-2 rounded ${percentage < 65 ? 'bg-red-500/20' : 'bg-slate-700/50'}`}>
          <p className="text-slate-400">Review</p>
          <p className="font-medium">&lt;65%</p>
        </div>
      </div>
    </div>
  )
}

export default ConfidenceMeter