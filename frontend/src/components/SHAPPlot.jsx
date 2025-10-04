import React, { useState, useEffect } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { Download, RefreshCw } from 'lucide-react'
import { getExplanation } from '../utils/api'

const SHAPPlot = ({ shapExplanation, prediction }) => {
  const [plotData, setPlotData] = useState([])
  const [plotType, setPlotType] = useState('waterfall')

  useEffect(() => {
    if (shapExplanation && shapExplanation.features) {
      // Prepare data for chart with safety checks
      const chartData = shapExplanation.features
        .filter(feature => feature && typeof feature.shap_value === 'number')
        .sort((a, b) => Math.abs(b.shap_value || 0) - Math.abs(a.shap_value || 0))
        .slice(0, 10) // Top 10 features
        .map(feature => ({
          name: (feature.name || 'Unknown').replace('koi_', '').replace('_', ' '),
          fullName: feature.name || 'Unknown',
          value: feature.shap_value || 0,
          impact: Math.abs(feature.shap_value || 0),
          isPositive: (feature.shap_value || 0) > 0,
          featureValue: feature.value !== undefined ? feature.value : 'N/A'
        }))

      setPlotData(chartData)
    }
  }, [shapExplanation])

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload
      return (
        <div className="p-3 border rounded-lg shadow-lg" style={{backgroundColor: '#F6F4F7', borderColor: 'rgba(25, 122, 207, 0.2)'}}>
          <p className="font-medium" style={{color: '#162748'}}>{label || 'Unknown'}</p>
          <p className="text-sm" style={{color: '#197ACF'}}>
            Feature Value: <span style={{color: '#162748'}}>
              {data?.featureValue !== undefined ? 
                (typeof data.featureValue === 'number' ? data.featureValue.toFixed(3) : data.featureValue) 
                : 'N/A'
              }
            </span>
          </p>
          <p className="text-sm" style={{color: '#197ACF'}}>
            SHAP Value: <span style={{color: data?.isPositive ? '#dc2626' : '#059669'}}>
              {data?.value !== undefined ? data.value.toFixed(4) : 'N/A'}
            </span>
          </p>
          <p className="text-sm" style={{color: '#197ACF'}}>
            Impact: <span style={{color: '#162748'}}>
              {data?.impact !== undefined ? data.impact.toFixed(4) : 'N/A'}
            </span>
          </p>
        </div>
      )
    }
    return null
  }

  const renderWaterfallChart = () => {
    if (!plotData.length) return null

    // Create waterfall data with safety checks
    const baseValue = shapExplanation?.base_value || 0
    let cumulative = baseValue
    const waterfallData = [
      {
        name: 'Base',
        value: baseValue,
        cumulative: baseValue,
        type: 'base',
        height: Math.abs(baseValue),
        bottom: 0
      }
    ]

    plotData.forEach(item => {
      const itemValue = item?.value || 0
      const newCumulative = cumulative + itemValue
      waterfallData.push({
        name: item?.name || 'Unknown',
        value: itemValue,
        cumulative: newCumulative,
        bottom: Math.min(cumulative, newCumulative),
        height: Math.abs(itemValue),
        type: item?.isPositive ? 'positive' : 'negative',
        featureValue: item?.featureValue,
        impact: Math.abs(itemValue)
      })
      cumulative = newCumulative
    })

    waterfallData.push({
      name: 'Final',
      value: cumulative,
      cumulative: cumulative,
      type: 'final',
      height: Math.abs(cumulative),
      bottom: 0,
      impact: Math.abs(cumulative)
    })

    return (
      <ResponsiveContainer width="100%" height={400}>
        <BarChart data={waterfallData} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(25, 122, 207, 0.2)" />
          <XAxis 
            dataKey="name" 
            stroke="#197ACF" 
            fontSize={10}
            angle={-45}
            textAnchor="end"
            height={80}
          />
          <YAxis 
            stroke="#197ACF" 
            fontSize={12}
            tickFormatter={(value) => (value !== undefined && value !== null) ? value.toFixed(3) : '0'}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="height" stackId="waterfall">
            {waterfallData.map((entry, index) => (
              <Cell 
                key={`cell-${index}`} 
                fill={
                  entry.type === 'base' ? '#197ACF' :
                  entry.type === 'final' ? '#FDB81E' :
                  entry.type === 'positive' ? '#EF4444' : '#10B981'
                } 
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    )
  }

  const renderFeatureImportanceChart = () => {
    if (!plotData.length) return null

    return (
      <ResponsiveContainer width="100%" height={400}>
        <BarChart 
          data={plotData} 
          layout="horizontal"
          margin={{ top: 20, right: 30, left: 100, bottom: 20 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(25, 122, 207, 0.2)" />
          <XAxis 
            type="number"
            stroke="#197ACF" 
            fontSize={12}
            tickFormatter={(value) => (value !== undefined && value !== null) ? value.toFixed(3) : '0'}
          />
          <YAxis 
            type="category"
            dataKey="name" 
            stroke="#197ACF" 
            fontSize={10}
            width={90}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="value">
            {plotData.map((entry, index) => (
              <Cell 
                key={`cell-${index}`} 
                fill={entry.isPositive ? '#EF4444' : '#10B981'} 
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    )
  }

  return (
    <div className="space-y-4">
      {/* Chart Type Toggle */}
      <div className="flex items-center justify-center">
        <div className="flex space-x-2">
          <button
            onClick={() => setPlotType('waterfall')}
            className="px-4 py-2 rounded-full text-sm font-medium transition-all duration-300"
            style={plotType === 'waterfall' 
              ? {backgroundColor: '#197ACF', color: '#F6F4F7'} 
              : {backgroundColor: 'rgba(25, 122, 207, 0.1)', color: '#162748', border: '1px solid rgba(25, 122, 207, 0.2)'}
            }
            onMouseEnter={(e) => {
              if (plotType !== 'waterfall') {
                e.target.style.backgroundColor = 'rgba(25, 122, 207, 0.2)'
              }
            }}
            onMouseLeave={(e) => {
              if (plotType !== 'waterfall') {
                e.target.style.backgroundColor = 'rgba(25, 122, 207, 0.1)'
              }
            }}
          >
            Waterfall
          </button>
          <button
            onClick={() => setPlotType('importance')}
            className="px-4 py-2 rounded-full text-sm font-medium transition-all duration-300"
            style={plotType === 'importance' 
              ? {backgroundColor: '#197ACF', color: '#F6F4F7'} 
              : {backgroundColor: 'rgba(25, 122, 207, 0.1)', color: '#162748', border: '1px solid rgba(25, 122, 207, 0.2)'}
            }
            onMouseEnter={(e) => {
              if (plotType !== 'importance') {
                e.target.style.backgroundColor = 'rgba(25, 122, 207, 0.2)'
              }
            }}
            onMouseLeave={(e) => {
              if (plotType !== 'importance') {
                e.target.style.backgroundColor = 'rgba(25, 122, 207, 0.1)'
              }
            }}
          >
            Feature Impact
          </button>
        </div>
      </div>

      {/* Chart */}
      <div className="p-6 rounded-2xl border" style={{backgroundColor: '#F6F4F7', borderColor: 'rgba(25, 122, 207, 0.2)'}}>
        {plotData.length > 0 ? (
          <>
            {plotType === 'waterfall' ? renderWaterfallChart() : renderFeatureImportanceChart()}
          </>
        ) : (
          <div className="flex items-center justify-center h-64">
            <div className="flex items-center space-x-3">
              <RefreshCw className="w-6 h-6 animate-spin" style={{color: '#197ACF'}} />
              <span style={{color: '#197ACF'}}>Loading SHAP visualization...</span>
            </div>
          </div>
        )}
      </div>

      {/* Chart Legend */}
      <div className="grid grid-cols-2 gap-4 text-sm">
        <div className="space-y-2">
          <h5 className="font-semibold" style={{color: '#162748'}}>Color Legend</h5>
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-red-500 rounded"></div>
              <span style={{color: '#197ACF'}}>Pushes toward False Positive</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-green-500 rounded"></div>
              <span style={{color: '#197ACF'}}>Pushes toward Confirmed Planet</span>
            </div>
            {plotType === 'waterfall' && (
              <>
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 rounded" style={{backgroundColor: '#197ACF'}}></div>
                  <span style={{color: '#197ACF'}}>Base probability</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 rounded" style={{backgroundColor: '#FDB81E'}}></div>
                  <span style={{color: '#197ACF'}}>Final prediction</span>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <h5 className="font-semibold" style={{color: '#162748'}}>Interpretation</h5>
          <div className="leading-relaxed" style={{color: '#197ACF'}}>
            {plotType === 'waterfall' 
              ? "Shows how each feature contributes to moving from base probability to final prediction."
              : "Shows the magnitude and direction of each feature's impact on the prediction."
            }
          </div>
        </div>
      </div>
    </div>
  )
}

export default SHAPPlot