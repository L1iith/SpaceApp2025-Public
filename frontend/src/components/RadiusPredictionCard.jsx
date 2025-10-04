import React from 'react'
import { Ruler, Globe, TrendingUp } from 'lucide-react'

const RadiusPredictionCard = ({ radiusPrediction }) => {
  if (!radiusPrediction || radiusPrediction.error) {
    return (
      <div className="glass-card rounded-2xl p-8 shadow-lg border border-white/20">
        <div className="flex items-center space-x-3 mb-6">
          <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{backgroundColor: 'rgba(253, 184, 30, 0.1)'}}>
            <Ruler className="w-5 h-5" style={{color: '#FDB81E'}} />
          </div>
          <h3 className="text-lg font-bold" style={{color: '#162748'}}>Planetary Radius Prediction</h3>
        </div>
        <div className="text-center py-8">
          <p style={{color: '#197ACF'}}>
            {radiusPrediction?.error || 'Radius prediction not available'}
          </p>
        </div>
      </div>
    )
  }

  const { predicted_radius_earth_radii, confidence, is_rocky } = radiusPrediction
  
  // Determine planet type based on radius
  const getPlanetType = (radius) => {
    if (radius < 1.25) return { type: 'Super-Earth', color: '#059669', icon: '🌍' }
    if (radius < 2.0) return { type: 'Sub-Neptune', color: '#197ACF', icon: '🌊' }
    if (radius < 4.0) return { type: 'Neptune-like', color: '#0ea5e9', icon: '💙' }
    return { type: 'Gas Giant', color: '#7c3aed', icon: '🪐' }
  }

  const planetType = getPlanetType(predicted_radius_earth_radii)
  
  return (
    <div className="glass-card rounded-2xl p-8 shadow-lg border border-white/20">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{backgroundColor: 'rgba(253, 184, 30, 0.1)'}}>
            <Ruler className="w-5 h-5" style={{color: '#FDB81E'}} />
          </div>
          <h3 className="text-lg font-bold" style={{color: '#162748'}}>Planetary Radius Prediction</h3>
        </div>
        <div className="flex items-center space-x-2">
          <div className={`w-3 h-3 rounded-full ${
            confidence === 'model_based' ? 'bg-green-500' : 'bg-yellow-500'
          }`}></div>
          <span className="text-xs capitalize" style={{color: '#197ACF'}}>{confidence}</span>
        </div>
      </div>

      {/* Main Radius Display */}
      <div className="text-center mb-8">
        <div className="text-6xl font-bold mb-2" style={{color: '#162748'}}>
          {predicted_radius_earth_radii.toFixed(2)}
          <span className="text-2xl ml-2" style={{color: '#197ACF'}}>R⊕</span>
        </div>
        <div className="text-lg mb-4" style={{color: '#197ACF'}}>Earth Radii</div>
        
        {/* Planet Type */}
        <div className="flex items-center justify-center space-x-2 mb-4">
          <span className="text-2xl">{planetType.icon}</span>
          <span className="text-lg font-semibold" style={{color: planetType.color}}>
            {planetType.type}
          </span>
        </div>
      </div>

      {/* Characteristics Grid */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="rounded-xl p-4 text-center border" style={{backgroundColor: 'rgba(25, 122, 207, 0.05)', borderColor: 'rgba(25, 122, 207, 0.2)'}}>
          <div className="flex items-center justify-center space-x-2 mb-2">
            <Globe className="w-4 h-4" style={{color: '#197ACF'}} />
            <span className="text-sm" style={{color: '#197ACF'}}>Composition</span>
          </div>
          <div className={`font-semibold`} style={{color: is_rocky ? '#059669' : '#197ACF'}}>
            {is_rocky ? 'Rocky' : 'Gaseous'}
          </div>
          <div className="text-xs mt-1" style={{color: '#197ACF'}}>
            {is_rocky ? '≤ 2.0 R⊕' : '> 2.0 R⊕'}
          </div>
        </div>
        
        <div className="rounded-xl p-4 text-center border" style={{backgroundColor: 'rgba(25, 122, 207, 0.05)', borderColor: 'rgba(25, 122, 207, 0.2)'}}>
          <div className="flex items-center justify-center space-x-2 mb-2">
            <TrendingUp className="w-4 h-4" style={{color: '#197ACF'}} />
            <span className="text-sm" style={{color: '#197ACF'}}>Relative Size</span>
          </div>
          <div className="font-semibold" style={{color: '#162748'}}>
            {predicted_radius_earth_radii > 1 ? 
              `${predicted_radius_earth_radii.toFixed(1)}× Larger` : 
              `${(1/predicted_radius_earth_radii).toFixed(1)}× Smaller`
            }
          </div>
          <div className="text-xs mt-1" style={{color: '#197ACF'}}>vs Earth</div>
        </div>
      </div>

      {/* Visual Scale Comparison */}
      <div className="mb-6">
        <div className="flex items-center justify-between text-xs mb-2" style={{color: '#197ACF'}}>
          <span>Earth</span>
          <span>This Planet</span>
          <span>Neptune</span>
        </div>
        <div className="flex items-center justify-between">
          {/* Earth */}
          <div className="w-6 h-6 bg-green-500 rounded-full"></div>
          
          {/* Scale bar */}
          <div className="flex-1 mx-4 h-2 rounded-full relative" style={{backgroundColor: 'rgba(25, 122, 207, 0.2)'}}>
            <div 
              className="h-2 rounded-full"
              style={{ 
                backgroundColor: '#FDB81E',
                width: `${Math.min((predicted_radius_earth_radii / 4) * 100, 100)}%` 
              }}
            ></div>
            <div 
              className="absolute top-1/2 transform -translate-y-1/2 w-3 h-3 rounded-full border-2"
              style={{ 
                backgroundColor: '#FDB81E',
                borderColor: '#F6F4F7',
                left: `${Math.min((predicted_radius_earth_radii / 4) * 100, 95)}%` 
              }}
            ></div>
          </div>
          
          {/* Neptune */}
          <div className="w-8 h-8 rounded-full" style={{backgroundColor: '#197ACF'}}></div>
        </div>
        <div className="flex justify-center mt-2">
          <span className="text-xs" style={{color: '#197ACF'}}>
            Scale: Earth (1.0) → Neptune (3.9 R⊕)
          </span>
        </div>
      </div>

      {/* Additional Info */}
      <div className="text-xs rounded-lg p-4 border" style={{color: '#197ACF', backgroundColor: 'rgba(25, 122, 207, 0.05)', borderColor: 'rgba(25, 122, 207, 0.2)'}}>
        <p className="mb-2">
          <strong style={{color: '#162748'}}>Model Confidence:</strong> {confidence === 'model_based' ? 'High' : 'Medium'} 
          - Predicted using transit depth, stellar parameters, and orbital characteristics
        </p>
        <p>
          <strong style={{color: '#162748'}}>Classification:</strong> {is_rocky ? 'Potentially habitable' : 'Gas envelope present'} 
          based on radius threshold
        </p>
      </div>
    </div>
  )
}

export default RadiusPredictionCard