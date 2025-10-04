import React from 'react'
import { Brain, Zap, Target } from 'lucide-react'

const ModelBreakdown = ({ models }) => {
  const xgboostPercentage = models.xgboost * 100
  const cnnPercentage = models.cnn ? models.cnn * 100 : null
  const ensemblePercentage = models.ensemble * 100

  return (
    <div className="card">
      <h3 className="text-lg font-semibold mb-4 flex items-center space-x-2">
        <Brain className="w-5 h-5 text-purple-400" />
        <span>Model Breakdown</span>
      </h3>

      <div className="space-y-4">
        {/* XGBoost Model */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Zap className="w-4 h-4 text-blue-400" />
              <span className="text-sm font-medium">XGBoost (Tabular)</span>
            </div>
            <span className="text-sm text-blue-400 font-medium">
              {xgboostPercentage.toFixed(1)}%
            </span>
          </div>
          <div className="w-full bg-slate-700 rounded-full h-2">
            <div 
              className="bg-blue-500 h-2 rounded-full transition-all duration-1000"
              style={{ width: `${xgboostPercentage}%` }}
            ></div>
          </div>
          <p className="text-xs text-slate-400">
            Analyzes 21 engineered features from KOI catalog data
          </p>
        </div>

        {/* CNN Model */}
        {cnnPercentage && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Target className="w-4 h-4 text-green-400" />
                <span className="text-sm font-medium">CNN (Light Curve)</span>
              </div>
              <span className="text-sm text-green-400 font-medium">
                {cnnPercentage.toFixed(1)}%
              </span>
            </div>
            <div className="w-full bg-slate-700 rounded-full h-2">
              <div 
                className="bg-green-500 h-2 rounded-full transition-all duration-1000"
                style={{ width: `${cnnPercentage}%` }}
              ></div>
            </div>
            <p className="text-xs text-slate-400">
              Analyzes phase-folded light curve time series data
            </p>
          </div>
        )}

        {/* Ensemble Result */}
        <div className="border-t border-slate-600 pt-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Brain className="w-4 h-4 text-purple-400" />
                <span className="text-sm font-medium">Ensemble Prediction</span>
              </div>
              <span className="text-sm text-purple-400 font-medium">
                {ensemblePercentage.toFixed(1)}%
              </span>
            </div>
            <div className="w-full bg-slate-700 rounded-full h-3">
              <div 
                className="bg-purple-500 h-3 rounded-full transition-all duration-1000"
                style={{ width: `${ensemblePercentage}%` }}
              ></div>
            </div>
            <p className="text-xs text-slate-400">
              {cnnPercentage 
                ? "Weighted combination: 40% XGBoost + 60% CNN"
                : "XGBoost only (no light curve data available)"
              }
            </p>
          </div>
        </div>

        {/* Model Agreement */}
        {cnnPercentage && (
          <div className="bg-slate-700/50 p-3 rounded-lg">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-300">Model Agreement</span>
              <span className={`text-sm font-medium ${
                Math.abs(xgboostPercentage - cnnPercentage) < 10 
                  ? 'text-green-400' 
                  : Math.abs(xgboostPercentage - cnnPercentage) < 20
                  ? 'text-yellow-400'
                  : 'text-red-400'
              }`}>
                {Math.abs(xgboostPercentage - cnnPercentage) < 10 
                  ? 'Strong' 
                  : Math.abs(xgboostPercentage - cnnPercentage) < 20
                  ? 'Moderate'
                  : 'Weak'
                }
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Difference: {Math.abs(xgboostPercentage - cnnPercentage).toFixed(1)}%
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default ModelBreakdown