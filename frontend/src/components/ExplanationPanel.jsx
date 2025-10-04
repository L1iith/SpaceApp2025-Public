import React, { useState } from 'react'
import { Brain, TrendingUp, AlertCircle, Download, Eye } from 'lucide-react'
import SHAPPlot from './SHAPPlot'

const ExplanationPanel = ({ shapExplanation, prediction }) => {
  const [activeView, setActiveView] = useState('summary')

  if (!shapExplanation) {
    return (
      <div className="card">
        <h3 className="text-lg font-semibold mb-4 flex items-center space-x-2">
          <Brain className="w-5 h-5 text-purple-400" />
          <span>AI Explanation</span>
        </h3>
        <div className="text-center py-8">
          <AlertCircle className="w-12 h-12 text-slate-500 mx-auto mb-4" />
          <p className="text-slate-400">No explanation data available</p>
        </div>
      </div>
    )
  }

  const views = [
    { id: 'summary', label: 'Summary', icon: Brain },
    { id: 'features', label: 'Features', icon: TrendingUp },
    { id: 'plot', label: 'SHAP Plot', icon: Eye },
  ]

  return (
    <div className="space-y-6">
      {/* Navigation */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold flex items-center space-x-2">
            <Brain className="w-5 h-5 text-purple-400" />
            <span>AI Explanation</span>
          </h3>
        </div>

        <div className="flex space-x-1 p-1 bg-slate-700/50 rounded-lg">
          {views.map((view) => {
            const Icon = view.icon
            return (
              <button
                key={view.id}
                onClick={() => setActiveView(view.id)}
                className={`flex items-center space-x-2 px-3 py-2 rounded-md transition-all flex-1 justify-center ${
                  activeView === view.id
                    ? 'bg-purple-600 text-white shadow-lg'
                    : 'text-slate-400 hover:text-white hover:bg-slate-600/50'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-sm font-medium">{view.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Content */}
      <div className="card">
        {activeView === 'summary' && (
          <div className="space-y-4">
            <h4 className="font-semibold text-purple-400 mb-3">Why this classification?</h4>
            
            <div className="space-y-3">
              {shapExplanation.top_3_reasons.map((reason, index) => (
                <div key={index} className="flex items-start space-x-3 p-3 bg-slate-700/50 rounded-lg">
                  <div className="w-6 h-6 bg-purple-600 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0">
                    {index + 1}
                  </div>
                  <p className="text-slate-300 text-sm leading-relaxed">{reason}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg">
              <h5 className="font-medium text-blue-300 mb-2">Model Confidence Breakdown</h5>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-slate-400">Base Probability</p>
                  <p className="text-white font-medium">
                    {(shapExplanation.base_value * 100).toFixed(1)}%
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Final Prediction</p>
                  <p className={`font-medium ${
                    prediction?.prediction === 'CONFIRMED' ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {prediction ? (prediction.confidence * 100).toFixed(1) : 'N/A'}%
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeView === 'features' && (
          <div className="space-y-4">
            <h4 className="font-semibold text-purple-400 mb-3">Feature Impact Analysis</h4>
            
            <div className="space-y-3">
              {shapExplanation.features
                .sort((a, b) => Math.abs(b.shap_value) - Math.abs(a.shap_value))
                .slice(0, 8) // Show top 8 features
                .map((feature, index) => {
                  const impact = Math.abs(feature.shap_value)
                  const maxImpact = Math.max(...shapExplanation.features.map(f => Math.abs(f.shap_value)))
                  const percentage = (impact / maxImpact) * 100
                  const isPositive = feature.shap_value > 0

                  return (
                    <div key={feature.name} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <span className="text-sm font-medium text-slate-300">
                            {feature.name.replace('koi_', '').replace('_', ' ')}
                          </span>
                          <span className="text-xs text-slate-500">
                            = {feature.value}
                          </span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <span className={`text-sm font-medium ${
                            isPositive ? 'text-red-400' : 'text-green-400'
                          }`}>
                            {isPositive ? '+' : ''}{feature.shap_value.toFixed(3)}
                          </span>
                          <span className={`text-xs px-2 py-1 rounded ${
                            feature.impact === 'strong_positive' || feature.impact === 'strong_negative'
                              ? 'bg-red-500/20 text-red-300'
                            : feature.impact === 'moderate_positive' || feature.impact === 'moderate_negative'
                              ? 'bg-yellow-500/20 text-yellow-300'
                              : 'bg-blue-500/20 text-blue-300'
                          }`}>
                            {feature.impact.replace('_', ' ')}
                          </span>
                        </div>
                      </div>
                      
                      <div className="w-full bg-slate-700 rounded-full h-2">
                        <div 
                          className={`h-2 rounded-full ${
                            isPositive ? 'bg-red-500' : 'bg-green-500'
                          }`}
                          style={{ width: `${percentage}%` }}
                        ></div>
                      </div>
                    </div>
                  )
                })}
            </div>

            <div className="mt-6 text-xs text-slate-400">
              <p className="mb-2"><strong>Legend:</strong></p>
              <div className="grid grid-cols-2 gap-2">
                <span className="flex items-center space-x-2">
                  <div className="w-3 h-3 bg-red-500 rounded"></div>
                  <span>Increases false positive probability</span>
                </span>
                <span className="flex items-center space-x-2">
                  <div className="w-3 h-3 bg-green-500 rounded"></div>
                  <span>Increases planet probability</span>
                </span>
              </div>
            </div>
          </div>
        )}

        {activeView === 'plot' && (
          <SHAPPlot 
            shapExplanation={shapExplanation}
            prediction={prediction}
          />
        )}
      </div>

      {/* Technical Details */}
      <div className="card">
        <h4 className="font-semibold text-purple-400 mb-3">Technical Details</h4>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="space-y-2">
            <p className="text-slate-400">Explanation Method</p>
            <p className="text-white font-medium">SHAP (SHapley Additive exPlanations)</p>
          </div>
          
          <div className="space-y-2">
            <p className="text-slate-400">Model Type</p>
            <p className="text-white font-medium">XGBoost TreeExplainer</p>
          </div>
          
          <div className="space-y-2">
            <p className="text-slate-400">Features Analyzed</p>
            <p className="text-white font-medium">{shapExplanation.features.length}</p>
          </div>
          
          <div className="space-y-2">
            <p className="text-slate-400">Base Value</p>
            <p className="text-white font-medium">
              {(shapExplanation.base_value * 100).toFixed(2)}%
            </p>
          </div>
        </div>

        <div className="mt-4 p-3 bg-slate-700/30 rounded-lg">
          <p className="text-xs text-slate-400 leading-relaxed">
            <strong>SHAP values</strong> explain how each feature contributes to the final prediction 
            compared to the base probability. Positive values push toward "False Positive" classification, 
            while negative values push toward "Confirmed Planet" classification.
          </p>
        </div>
      </div>
    </div>
  )
}

export default ExplanationPanel