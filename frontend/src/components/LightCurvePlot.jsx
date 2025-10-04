import React, { useState, useEffect } from 'react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts'
import { Download, RefreshCw, Eye } from 'lucide-react'
import { getLightCurve } from '../utils/api'

const LightCurvePlot = ({ koiData, prediction }) => {
  const [lightCurveData, setLightCurveData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [showTransitMarkers, setShowTransitMarkers] = useState(true)

  useEffect(() => {
    if (koiData?.koi_id) {
      fetchLightCurve()
    }
  }, [koiData?.koi_id])

  const fetchLightCurve = async () => {
    if (!koiData?.koi_id) return

    setLoading(true)
    setError(null)

    try {
      const data = await getLightCurve(koiData.koi_id, true)
      
      // Convert to chart format
      const chartData = data.time.map((time, index) => ({
        phase: time,
        flux: data.flux[index],
        time: time
      }))

      setLightCurveData(chartData)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="p-3 border rounded-lg shadow-lg" style={{backgroundColor: '#F6F4F7', borderColor: 'rgba(25, 122, 207, 0.2)'}}>
          <p style={{color: '#197ACF'}}>
            Phase: <span className="font-medium" style={{color: '#162748'}}>{label?.toFixed(3)}</span>
          </p>
          <p style={{color: '#197ACF'}}>
            Flux: <span className="font-medium" style={{color: '#162748'}}>{payload[0].value?.toFixed(6)}</span>
          </p>
        </div>
      )
    }
    return null
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex items-center space-x-3">
          <RefreshCw className="w-6 h-6 animate-spin" style={{color: '#197ACF'}} />
          <span style={{color: '#197ACF'}}>Loading light curve...</span>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-4">
        <p style={{color: '#dc2626'}}>Failed to load light curve: {error}</p>
        <button 
          onClick={fetchLightCurve}
          className="flex items-center space-x-2 px-4 py-2 rounded-full font-medium transition-all duration-300"
          style={{backgroundColor: 'rgba(25, 122, 207, 0.1)', color: '#162748', border: '1px solid rgba(25, 122, 207, 0.2)'}}
          onMouseEnter={(e) => e.target.style.backgroundColor = 'rgba(25, 122, 207, 0.2)'}
          onMouseLeave={(e) => e.target.style.backgroundColor = 'rgba(25, 122, 207, 0.1)'}
        >
          <RefreshCw className="w-4 h-4" />
          <span>Retry</span>
        </button>
      </div>
    )
  }

  if (!lightCurveData) {
    return (
      <div className="flex items-center justify-center h-64">
        <p style={{color: '#197ACF'}}>No light curve data available</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold" style={{color: '#162748'}}>Phase-Folded Light Curve</h3>
        <div className="flex items-center space-x-3">
          <button
            onClick={() => setShowTransitMarkers(!showTransitMarkers)}
            className="flex items-center space-x-2 px-4 py-2 rounded-full text-sm font-medium transition-all duration-300"
            style={showTransitMarkers 
              ? {backgroundColor: '#197ACF', color: '#F6F4F7'} 
              : {backgroundColor: 'rgba(25, 122, 207, 0.1)', color: '#162748', border: '1px solid rgba(25, 122, 207, 0.2)'}
            }
            onMouseEnter={(e) => {
              if (!showTransitMarkers) {
                e.target.style.backgroundColor = 'rgba(25, 122, 207, 0.2)'
              }
            }}
            onMouseLeave={(e) => {
              if (!showTransitMarkers) {
                e.target.style.backgroundColor = 'rgba(25, 122, 207, 0.1)'
              }
            }}
          >
            <Eye className="w-4 h-4" />
            <span>Transit Markers</span>
          </button>
        </div>
      </div>

      {/* Chart */}
      <div className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={lightCurveData}
            margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(25, 122, 207, 0.2)" />
            <XAxis 
              dataKey="phase"
              stroke="#197ACF"
              fontSize={12}
              tickFormatter={(value) => value.toFixed(2)}
            />
            <YAxis 
              stroke="#197ACF"
              fontSize={12}
              domain={['dataMin - 0.001', 'dataMax + 0.001']}
              tickFormatter={(value) => value.toFixed(4)}
            />
            <Tooltip content={<CustomTooltip />} />
            
            {/* Transit markers */}
            {showTransitMarkers && (
              <>
                <ReferenceLine 
                  x={0} 
                  stroke="#EF4444" 
                  strokeDasharray="2 2" 
                  strokeWidth={2}
                  label={{ value: "Transit Center", position: "top" }}
                />
                {koiData?.koi_duration && koiData?.koi_period && (
                  <>
                    <ReferenceLine 
                      x={-koiData.koi_duration / (24 * koiData.koi_period) / 2} 
                      stroke="#F59E0B" 
                      strokeDasharray="1 1" 
                      strokeWidth={1}
                    />
                    <ReferenceLine 
                      x={koiData.koi_duration / (24 * koiData.koi_period) / 2} 
                      stroke="#F59E0B" 
                      strokeDasharray="1 1" 
                      strokeWidth={1}
                    />
                  </>
                )}
              </>
            )}
            
            <Line 
              type="monotone" 
              dataKey="flux" 
              stroke="#197ACF" 
              strokeWidth={2}
              dot={false}
              connectNulls={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Chart Info */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
        <div className="p-4 rounded-xl border" style={{backgroundColor: 'rgba(25, 122, 207, 0.05)', borderColor: 'rgba(25, 122, 207, 0.2)'}}>
          <p style={{color: '#197ACF'}}>Data Points</p>
          <p className="font-semibold text-xl" style={{color: '#162748'}}>{lightCurveData.length}</p>
        </div>
        <div className="p-4 rounded-xl border" style={{backgroundColor: 'rgba(25, 122, 207, 0.05)', borderColor: 'rgba(25, 122, 207, 0.2)'}}>
          <p style={{color: '#197ACF'}}>Period</p>
          <p className="font-semibold text-xl" style={{color: '#162748'}}>
            {koiData?.koi_period?.toFixed(2) || 'N/A'} days
          </p>
        </div>
        <div className="p-4 rounded-xl border" style={{backgroundColor: 'rgba(25, 122, 207, 0.05)', borderColor: 'rgba(25, 122, 207, 0.2)'}}>
          <p style={{color: '#197ACF'}}>Transit Depth</p>
          <p className="font-semibold text-xl" style={{color: '#162748'}}>
            {koiData?.koi_depth?.toFixed(0) || 'N/A'} ppm
          </p>
        </div>
        <div className="p-4 rounded-xl border" style={{backgroundColor: 'rgba(25, 122, 207, 0.05)', borderColor: 'rgba(25, 122, 207, 0.2)'}}>
          <p style={{color: '#197ACF'}}>Duration</p>
          <p className="font-semibold text-xl" style={{color: '#162748'}}>
            {koiData?.koi_duration?.toFixed(1) || 'N/A'} hrs
          </p>
        </div>
      </div>
    </div>
  )
}

export default LightCurvePlot