import React from 'react'
import { Droplets, Thermometer, Globe, TrendingUp, Sun, Zap } from 'lucide-react'

const HabitabilityCard = ({ habitabilityPrediction }) => {
  if (!habitabilityPrediction || habitabilityPrediction.error) {
    return (
      <div className="glass-card rounded-2xl p-8 shadow-lg border border-white/20">
        <div className="flex items-center space-x-3 mb-6">
          <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{backgroundColor: 'rgba(5, 150, 105, 0.1)'}}>
            <Droplets className="w-5 h-5" style={{color: '#059669'}} />
          </div>
          <h3 className="text-lg font-bold" style={{color: '#162748'}}>Habitability Assessment</h3>
        </div>
        <div className="text-center py-8">
          <p style={{color: '#197ACF'}}>
            {habitabilityPrediction?.error || 'Habitability assessment not available'}
          </p>
        </div>
      </div>
    )
  }

  const { prediction, confidence, factors } = habitabilityPrediction
  const isHabitable = prediction === 'HABITABLE'
  
  // Temperature zone classification
  const getTemperatureZone = (temp) => {
    if (temp < 200) return { zone: 'Too Cold', color: '#197ACF', bg: 'rgba(25, 122, 207, 0.1)' }
    if (temp <= 350) return { zone: 'Habitable Zone', color: '#059669', bg: 'rgba(5, 150, 105, 0.1)' }
    if (temp <= 500) return { zone: 'Too Hot', color: '#FDB81E', bg: 'rgba(253, 184, 30, 0.1)' }
    return { zone: 'Extremely Hot', color: '#dc2626', bg: 'rgba(220, 38, 38, 0.1)' }
  }

  const tempZone = getTemperatureZone(factors.temperature_k)
  
  return (
    <div className="glass-card rounded-2xl p-8 shadow-lg border border-white/20">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{
            backgroundColor: isHabitable ? 'rgba(5, 150, 105, 0.1)' : 'rgba(220, 38, 38, 0.1)'
          }}>
            <Droplets className="w-5 h-5" style={{color: isHabitable ? '#059669' : '#dc2626'}} />
          </div>
          <h3 className="text-lg font-bold" style={{color: '#162748'}}>Habitability Assessment</h3>
        </div>
        <div className="flex items-center space-x-2">
          <div className={`w-3 h-3 rounded-full ${isHabitable ? 'bg-green-500' : 'bg-red-500'}`}></div>
          <span className="text-xs" style={{color: '#197ACF'}}>AI Confidence: {(confidence * 100).toFixed(1)}%</span>
        </div>
      </div>

      {/* Main Habitability Status */}
      <div className="text-center mb-8">
        <div className="text-4xl font-bold mb-4" style={{color: isHabitable ? '#059669' : '#dc2626'}}>
          {isHabitable ? '🌍 POTENTIALLY HABITABLE' : '🚫 NOT HABITABLE'}
        </div>
        <div className="text-lg mb-4" style={{color: '#197ACF'}}>
          {isHabitable ? 'Meets key habitability criteria' : 'Fails key habitability criteria'}
        </div>
        
        {/* Confidence Score */}
        <div className="flex items-center justify-center space-x-4 mb-6">
          <span className="text-sm" style={{color: '#197ACF'}}>Habitability Score:</span>
          <div className="flex items-center space-x-2">
            <div className="w-32 rounded-full h-3" style={{backgroundColor: 'rgba(25, 122, 207, 0.2)'}}>
              <div 
                className="h-3 rounded-full"
                style={{ 
                  backgroundColor: isHabitable ? '#059669' : '#dc2626',
                  width: `${confidence * 100}%` 
                }}
              ></div>
            </div>
            <span className="text-sm font-semibold" style={{color: '#162748'}}>
              {(factors.habitability_score * 100).toFixed(1)}%
            </span>
          </div>
        </div>
      </div>

      {/* Habitability Factors Grid */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        {/* Temperature */}
        <div className="rounded-xl p-4 border-2" style={{
          backgroundColor: factors.in_habitable_zone ? 'rgba(5, 150, 105, 0.1)' : 'rgba(220, 38, 38, 0.1)',
          borderColor: factors.in_habitable_zone ? 'rgba(5, 150, 105, 0.3)' : 'rgba(220, 38, 38, 0.3)'
        }}>
          <div className="flex items-center space-x-2 mb-2">
            <Thermometer className="w-4 h-4" style={{color: factors.in_habitable_zone ? '#059669' : '#dc2626'}} />
            <span className="text-sm font-medium" style={{color: '#162748'}}>Temperature</span>
            {factors.in_habitable_zone && <span style={{color: '#059669'}}>✓</span>}
          </div>
          <div className="text-2xl font-bold mb-1" style={{color: '#162748'}}>
            {Math.round(factors.temperature_k)} K
          </div>
          <div className="text-xs px-2 py-1 rounded" style={{backgroundColor: tempZone.bg, color: tempZone.color}}>
            {tempZone.zone}
          </div>
          <div className="text-xs mt-1" style={{color: '#197ACF'}}>
            Habitable: 200-350K
          </div>
        </div>

        {/* Radius/Composition */}
        <div className="rounded-xl p-4 border-2" style={{
          backgroundColor: factors.is_rocky ? 'rgba(5, 150, 105, 0.1)' : 'rgba(253, 184, 30, 0.1)',
          borderColor: factors.is_rocky ? 'rgba(5, 150, 105, 0.3)' : 'rgba(253, 184, 30, 0.3)'
        }}>
          <div className="flex items-center space-x-2 mb-2">
            <Globe className="w-4 h-4" style={{color: factors.is_rocky ? '#059669' : '#FDB81E'}} />
            <span className="text-sm font-medium" style={{color: '#162748'}}>Composition</span>
            {factors.is_rocky && <span style={{color: '#059669'}}>✓</span>}
          </div>
          <div className="text-2xl font-bold mb-1" style={{color: '#162748'}}>
            {factors.radius_earth_radii.toFixed(1)} R⊕
          </div>
          <div className="text-xs px-2 py-1 rounded" style={{
            backgroundColor: factors.is_rocky ? 'rgba(5, 150, 105, 0.2)' : 'rgba(253, 184, 30, 0.2)',
            color: factors.is_rocky ? '#059669' : '#FDB81E'
          }}>
            {factors.is_rocky ? 'Rocky Planet' : 'Gas Envelope'}
          </div>
          <div className="text-xs mt-1" style={{color: '#197ACF'}}>
            Rocky: ≤ 2.0 R⊕
          </div>
        </div>
      </div>

      {/* Habitability Checklist */}
      <div className="mb-6">
        <h4 className="text-sm font-semibold mb-3" style={{color: '#162748'}}>Habitability Checklist</h4>
        <div className="space-y-2">
          <div className="flex items-center justify-between p-3 rounded-xl border" style={{backgroundColor: 'rgba(25, 122, 207, 0.05)', borderColor: 'rgba(25, 122, 207, 0.2)'}}>
            <div className="flex items-center space-x-2">
              <div className={`w-4 h-4 rounded-full flex items-center justify-center text-xs font-bold ${
                factors.in_habitable_zone ? 'bg-green-500 text-white' : 'bg-red-500 text-white'
              }`}>
                {factors.in_habitable_zone ? '✓' : '✗'}
              </div>
              <span className="text-sm" style={{color: '#162748'}}>Liquid water temperature range</span>
            </div>
            <span className="text-xs" style={{color: '#197ACF'}}>{Math.round(factors.temperature_k)}K</span>
          </div>
          
          <div className="flex items-center justify-between p-3 rounded-xl border" style={{backgroundColor: 'rgba(25, 122, 207, 0.05)', borderColor: 'rgba(25, 122, 207, 0.2)'}}>
            <div className="flex items-center space-x-2">
              <div className={`w-4 h-4 rounded-full flex items-center justify-center text-xs font-bold ${
                factors.is_rocky ? 'bg-green-500 text-white' : 'bg-orange-500 text-white'
              }`}>
                {factors.is_rocky ? '✓' : '?'}
              </div>
              <span className="text-sm" style={{color: '#162748'}}>Solid surface (rocky composition)</span>
            </div>
            <span className="text-xs" style={{color: '#197ACF'}}>{factors.radius_earth_radii.toFixed(1)} R⊕</span>
          </div>
          
          <div className="flex items-center justify-between p-3 rounded-xl border" style={{backgroundColor: 'rgba(25, 122, 207, 0.05)', borderColor: 'rgba(25, 122, 207, 0.2)'}}>
            <div className="flex items-center space-x-2">
              <div className="w-4 h-4 rounded-full flex items-center justify-center text-xs font-bold" style={{backgroundColor: '#197ACF', color: '#F6F4F7'}}>
                ?
              </div>
              <span className="text-sm" style={{color: '#162748'}}>Atmospheric retention capability</span>
            </div>
            <span className="text-xs" style={{color: '#197ACF'}}>Unknown</span>
          </div>
        </div>
      </div>

      {/* Earth Comparison */}
      <div className="mb-6 p-4 rounded-xl border" style={{backgroundColor: 'rgba(253, 184, 30, 0.05)', borderColor: 'rgba(253, 184, 30, 0.2)'}}>
        <div className="flex items-center space-x-2 mb-3">
          <Sun className="w-4 h-4" style={{color: '#FDB81E'}} />
          <span className="text-sm font-medium" style={{color: '#162748'}}>Compared to Earth</span>
        </div>
        <div className="grid grid-cols-2 gap-4 text-xs">
          <div>
            <span style={{color: '#197ACF'}}>Temperature:</span>
            <p className="font-medium" style={{color: '#162748'}}>
              {factors.temperature_k > 288 ? 
                `${Math.round(factors.temperature_k - 288)}K warmer` : 
                `${Math.round(288 - factors.temperature_k)}K cooler`
              }
            </p>
          </div>
          <div>
            <span style={{color: '#197ACF'}}>Size:</span>
            <p className="font-medium" style={{color: '#162748'}}>
              {factors.radius_earth_radii > 1 ? 
                `${factors.radius_earth_radii.toFixed(1)}× larger` : 
                `${(1/factors.radius_earth_radii).toFixed(1)}× smaller`
              }
            </p>
          </div>
        </div>
      </div>

      {/* Scientific Notes */}
      <div className="text-xs rounded-xl p-4 border" style={{backgroundColor: 'rgba(25, 122, 207, 0.05)', borderColor: 'rgba(25, 122, 207, 0.2)', color: '#197ACF'}}>
        <p className="mb-2">
          <strong style={{color: '#162748'}}>Assessment Method:</strong> Machine learning model trained on confirmed exoplanets
          with known temperature and radius constraints for habitability.
        </p>
        <p>
          <strong style={{color: '#162748'}}>Limitations:</strong> Does not account for atmospheric composition, magnetic field,
          or stellar activity. Further spectroscopic analysis recommended.
        </p>
      </div>
    </div>
  )
}

export default HabitabilityCard