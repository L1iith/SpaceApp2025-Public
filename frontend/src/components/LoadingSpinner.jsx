import React from 'react'
import { Loader2, Satellite } from 'lucide-react'

const LoadingSpinner = ({ message = "Analyzing exoplanet data..." }) => {
  return (
    <div className="flex flex-col items-center justify-center p-12">
      <div className="relative">
        {/* Outer ring */}
        <div className="w-20 h-20 border-4 border-nasa-gray-200 rounded-full animate-spin"></div>
        
        {/* Inner ring */}
        <div className="absolute top-2 left-2 w-16 h-16 border-4 border-nasa-blue border-t-transparent rounded-full animate-spin"></div>
        
        {/* Center icon */}
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
          <Satellite className="w-8 h-8 nasa-text animate-pulse-soft" />
        </div>
      </div>
      
      <div className="mt-8 text-center">
        <p className="text-nasa-gray-700 font-semibold text-lg">{message}</p>
        <p className="text-nasa-gray-500 text-sm mt-2">
          Running XGBoost + CNN ensemble...
        </p>
      </div>
      
      {/* Progress dots */}
      <div className="flex space-x-2 mt-6">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="w-3 h-3 bg-nasa-blue rounded-full animate-pulse-soft"
            style={{
              animationDelay: `${i * 0.3}s`,
              animationDuration: '1.5s'
            }}
          ></div>
        ))}
      </div>
    </div>
  )
}

export default LoadingSpinner