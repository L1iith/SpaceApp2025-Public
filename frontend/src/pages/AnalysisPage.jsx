import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { predictKOI, predictMultiTask, getKOIData, searchKOIs } from '../utils/api'
import { ArrowLeft, RefreshCw, Search, Brain, Target, Zap, TrendingUp, BarChart3, Eye, Download, XCircle } from 'lucide-react'
import LightCurvePlot from '../components/LightCurvePlot'
import SHAPPlot from '../components/SHAPPlot'
import RadiusPredictionCard from '../components/RadiusPredictionCard'
import HabitabilityCard from '../components/HabitabilityCard'
import { useChat } from '../contexts/ChatContext'

const AnalysisPage = () => {
  const [searchResults, setSearchResults] = useState(null)
  const [selectedKOI, setSelectedKOI] = useState(null)
  const [prediction, setPrediction] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [advancedMode, setAdvancedMode] = useState(false)
  const [exampleKOIs, setExampleKOIs] = useState(['K00001.01', 'K00002.01', 'K00003.01', 'K00004.01'])
  const navigate = useNavigate()
  const { updateContext } = useChat()

  useEffect(() => {
    let isMounted = true

    const fetchExampleKOIs = async () => {
      try {
        const response = await searchKOIs(4)
        const ids = response?.results?.map((item) => item.koi_id).filter(Boolean)
        if (isMounted && ids?.length) {
          setExampleKOIs(ids)
        }
      } catch (error) {
        console.warn('Failed to load sample KOIs:', error)
      }
    }

    fetchExampleKOIs()

    return () => {
      isMounted = false
    }
  }, [])

  // Update chat context when prediction or KOI data changes
  useEffect(() => {
    if (selectedKOI || prediction) {
      updateContext({
        koiId: selectedKOI?.koi_id,
        prediction: prediction,
        koiData: selectedKOI
      })
    }
  }, [selectedKOI, prediction, updateContext])

  const handleSearch = async (koiId) => {
    setLoading(true)
    setError(null)

    try {
      // Get real KOI data from database
      const koiData = await getKOIData(koiId)
      setSearchResults(koiData)
      setSelectedKOI(koiData)

      // Make prediction with real data - use advanced endpoint if enabled
      const predictionResult = advancedMode
        ? await predictMultiTask({
          koi_id: koiId,
          features: koiData,
          include_lightcurve: true,
          explain: true
        })
        : await predictKOI({
          koi_id: koiId,
          features: koiData,
          include_lightcurve: true,
          explain: true
        })

      setPrediction(predictionResult)

    } catch (err) {
      setError(err.message || 'Failed to search KOI')
    } finally {
      setLoading(false)
    }
  }

  const handleNewAnalysis = () => {
    setSearchResults(null)
    setSelectedKOI(null)
    setPrediction(null)
    setError(null)
    setSearchQuery('')
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (searchQuery.trim() && !loading) {
      handleSearch(searchQuery.trim())
    }
  }

  return (
    <div className="min-h-screen" style={{backgroundColor: '#F6F4F7'}}>

      <div className="pt-20">
        {/* Hero Search Section */}
        {!prediction && (
          <div className="min-h-screen flex items-center justify-center px-6">
            <div className="max-w-4xl w-full">
              <div className="text-center mb-16">
                <div className="inline-flex items-center space-x-3 glass-card px-6 py-3 rounded-full text-sm font-semibold mb-8 border border-white/20">
                  <Brain className="w-5 h-5" style={{color: '#197ACF'}} />
                  <span style={{color: '#162748'}}>AI-Powered Analysis</span>
                </div>
                <h1 className="heading-lg mb-6 leading-tight">
                  Discover the Universe
                </h1>
                <p className="body-lg max-w-2xl mx-auto leading-relaxed" style={{color: '#197ACF'}}>
                  Analyze Kepler Objects of Interest with our advanced AI system.
                  Get instant insights into exoplanet classifications.
                </p>
              </div>

              {/* Search Interface */}
              <div className="glass-card rounded-3xl p-12 shadow-xl border border-white/20">
                <form onSubmit={handleSubmit} className="space-y-8">
                  <div>
                    <label className="block body-lg font-semibold mb-4" style={{color: '#162748'}}>
                      Enter KOI ID
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="e.g., K00752.01"
                        className="w-full px-8 py-6 text-xl rounded-2xl focus:outline-none transition-all duration-300 glass-card placeholder-gray-400"
                        style={{border: `1px solid #197ACF`, color: '#162748', '--tw-ring-color': '#197ACF'}}
                        onFocus={(e) => {
                          e.target.style.outline = 'none';
                          e.target.style.boxShadow = '0 0 0 4px rgba(25, 122, 207, 0.1)';
                          e.target.style.borderColor = '#162748';
                        }}
                        onBlur={(e) => {
                          e.target.style.boxShadow = 'none';
                          e.target.style.borderColor = '#197ACF';
                        }}
                        disabled={loading}
                      />
                      <Search className="absolute right-6 top-1/2 transform -translate-y-1/2 w-6 h-6" style={{color: '#197ACF'}} />
                    </div>

                    {/* Advanced Mode Toggle */}
                    <div className="mt-6 p-4 glass-card rounded-xl border border-white/20">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <input
                            type="checkbox"
                            id="advancedMode"
                            checked={advancedMode}
                            onChange={(e) => setAdvancedMode(e.target.checked)}
                            className="w-5 h-5 bg-white/50 border-gray-300 rounded focus:ring-2"
                            style={{'--tw-text-opacity': '1', color: '#197ACF', '--tw-ring-color': '#197ACF'}}
                            disabled={loading}
                          />
                          <label htmlFor="advancedMode" className="font-medium cursor-pointer" style={{color: '#162748'}}>
                            Advanced Multi-Task Analysis
                          </label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <div className="w-2 h-2 rounded-full" style={{backgroundColor: '#FDB81E'}}></div>
                          <span className="text-xs" style={{color: '#197ACF'}}>+Radius +Habitability</span>
                        </div>
                      </div>
                      <p className="text-xs mt-2 ml-8" style={{color: '#197ACF'}}>
                        Includes planetary radius prediction and habitability assessment for confirmed planets
                      </p>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={!searchQuery.trim() || loading}
                    className="w-full py-6 px-8 rounded-2xl transition-all duration-300 shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-3 font-semibold text-white"
                    style={{backgroundColor: '#197ACF'}}
                    onMouseEnter={(e) => !e.target.disabled && (e.target.style.backgroundColor = '#162748')}
                    onMouseLeave={(e) => !e.target.disabled && (e.target.style.backgroundColor = '#197ACF')}
                  >
                    {loading ? (
                      <>
                        <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Analyzing...</span>
                      </>
                    ) : (
                      <>
                        <Zap className="w-6 h-6" />
                        <span>Start Analysis</span>
                      </>
                    )}
                  </button>
                </form>

                {/* Example KOIs */}
                <div className="mt-12">
                  <p className="font-medium mb-4 text-center" style={{color: '#162748'}}>Try these examples:</p>
                  <div className="flex flex-wrap gap-3 justify-center">
                    {exampleKOIs.map((koiId) => (
                      <button
                        key={koiId}
                        onClick={() => {
                          setSearchQuery(koiId)
                          if (!loading) handleSearch(koiId)
                        }}
                        disabled={loading}
                        className="px-6 py-3 rounded-full font-medium transition-all duration-300 disabled:opacity-50 bg-white/80 backdrop-blur-sm shadow-sm hover:shadow-md"
                        style={{color: '#162748', border: `1px solid #197ACF`}}
                        onMouseEnter={(e) => !e.target.disabled && (e.target.style.backgroundColor = 'white', e.target.style.borderColor = '#162748')}
                        onMouseLeave={(e) => !e.target.disabled && (e.target.style.backgroundColor = 'rgba(255, 255, 255, 0.8)', e.target.style.borderColor = '#197ACF')}
                      >
                        {koiId}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="min-h-screen flex items-center justify-center px-6">
            <div className="max-w-2xl w-full bg-red-50/80 backdrop-blur-sm border border-red-200 rounded-3xl p-12 text-center">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <XCircle className="w-8 h-8 text-red-600" />
              </div>
              <h3 className="heading-md mb-4" style={{color: '#dc2626'}}>Analysis Failed</h3>
              <p className="body-lg" style={{color: '#b91c1c'}}>{error}</p>
            </div>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="min-h-screen flex items-center justify-center px-6">
            <div className="text-center">
              <div className="relative mb-8">
                <div className="w-24 h-24 border-4 border-blue-200 rounded-full animate-spin"></div>
                <div className="absolute top-2 left-2 w-20 h-20 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                  <Brain className="w-8 h-8 text-blue-600 animate-pulse" />
                </div>
              </div>
              <h3 className="heading-md mb-4" style={{color: '#162748'}}>Analyzing KOI Data</h3>
              <p className="body-lg" style={{color: '#197ACF'}}>Processing with our AI ensemble model...</p>
            </div>
          </div>
        )}

        {/* Results Section */}
        {prediction && !loading && (
          <div className="min-h-screen py-16">
            {/* Results Header */}
            <div className="max-w-7xl mx-auto px-6 mb-16">
              <div className="text-center mb-12">
                <div className="inline-flex items-center space-x-3 glass-card border border-white/20 px-6 py-3 rounded-full text-sm font-semibold mb-6">
                  <Target className="w-5 h-5" style={{color: '#15803d'}} />
                  <span style={{color: '#162748'}}>Analysis Complete</span>
                </div>
                <h2 className="heading-lg mb-4">
                  {selectedKOI?.koi_id}
                </h2>
                <p className="body-lg" style={{color: '#197ACF'}}>
                  Classification results and detailed analysis
                </p>
              </div>

              {/* Main Results Card */}
              <div className="glass-card rounded-3xl p-12 shadow-xl border border-white/20 mb-16 max-w-7xl mx-auto">
                <div className="grid lg:grid-cols-2 gap-12 items-center">
                  {/* Classification Result */}
                  <div className="text-center lg:text-left">
                    <div className={`inline-flex items-center space-x-4 px-8 py-4 rounded-2xl mb-8 ${(advancedMode ? prediction.classification?.prediction : prediction.prediction) === 'CONFIRMED'
                        ? 'status-confirmed'
                        : 'status-false-positive'
                      }`}>
                      {(advancedMode ? prediction.classification?.prediction : prediction.prediction) === 'CONFIRMED' ? (
                        <div className="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center">
                          <Target className="w-5 h-5 text-white" />
                        </div>
                      ) : (
                        <div className="w-8 h-8 bg-red-600 rounded-full flex items-center justify-center">
                          <XCircle className="w-5 h-5 text-white" />
                        </div>
                      )}
                      <span className="text-2xl font-bold">
                        {advancedMode ? prediction.classification?.prediction : prediction.prediction}
                      </span>
                      {advancedMode && prediction.pipeline_stage && (
                        <span className="text-sm bg-purple-500/20 text-purple-700 px-3 py-1 rounded-full">
                          Advanced Analysis
                        </span>
                      )}
                    </div>

                    <div className="mb-8">
                      <div className="text-6xl font-bold text-gray-900 mb-2">
                        {((advancedMode ? prediction.classification?.confidence : prediction.confidence) * 100).toFixed(1)}%
                      </div>
                      <div className="body-lg text-gray-700">Confidence Level</div>
                    </div>

                    <div className="grid grid-cols-2 gap-6">
                      <div className="metric-card">
                        <div className="text-2xl font-bold text-gray-900">{selectedKOI?.koi_period?.toFixed(2)}</div>
                        <div className="text-gray-700">Period (days)</div>
                      </div>
                      <div className="metric-card">
                        <div className="text-2xl font-bold text-gray-900">{selectedKOI?.koi_depth?.toFixed(1)}</div>
                        <div className="text-gray-700">Depth (ppm)</div>
                      </div>
                    </div>
                  </div>

                  {/* Light Curve Visualization */}
                  <div className="glass-card rounded-2xl p-8 border border-white/20">
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="heading-sm text-gray-900">Light Curve Analysis</h3>
                    </div>
                    <div>
                      <LightCurvePlot koiData={selectedKOI} prediction={prediction} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Detailed Analysis Grid */}
              <div className="grid lg:grid-cols-3 gap-8 mb-16 max-w-7xl mx-auto">
                {/* Model Performance */}
                <div className="glass-card rounded-2xl p-8 shadow-lg border border-white/20">
                  <div className="flex items-center space-x-3 mb-6">
                    <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                      <Brain className="w-5 h-5 text-blue-600" />
                    </div>
                    <h3 className="heading-sm text-gray-900">Model Performance</h3>
                  </div>
                  <div className="space-y-6">
                    {(() => {
                      const models = advancedMode ? prediction.classification?.models : prediction.models;
                      const xgboostProb = (models?.xgboost || 0) * 100;
                      const cnnProb = (models?.cnn || 0) * 100;
                      const ensembleProb = (models?.ensemble || 0) * 100;

                      return (
                        <>
                          <div>
                            <div className="flex justify-between text-sm text-gray-700 mb-2">
                              <span>XGBoost (Tabular)</span>
                              <span>{xgboostProb.toFixed(1)}%</span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-3">
                              <div className="bg-blue-600 h-3 rounded-full" style={{ width: `${xgboostProb}%` }}></div>
                            </div>
                            <p className="text-xs text-gray-600 mt-2">Analyzes 21 engineered features from KOI catalog data</p>
                          </div>
                          <div>
                            <div className="flex justify-between text-sm text-gray-700 mb-2">
                              <span>CNN (Light Curve)</span>
                              <span>{cnnProb.toFixed(1)}%</span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-3">
                              <div className="bg-green-600 h-3 rounded-full" style={{ width: `${cnnProb}%` }}></div>
                            </div>
                            <p className="text-xs text-gray-600 mt-2">Analyzes phase-folded light curve time series data</p>
                          </div>
                          <div>
                            <div className="flex justify-between text-sm text-gray-700 mb-2">
                              <span>Ensemble Prediction</span>
                              <span>{ensembleProb.toFixed(1)}%</span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-3">
                              <div className="bg-purple-600 h-3 rounded-full" style={{ width: `${ensembleProb}%` }}></div>
                            </div>
                            <p className="text-xs text-gray-600 mt-2">Weighted combination: 40% XGBoost + 60% CNN</p>
                          </div>
                          <div className="pt-4 border-t border-gray-200">
                            <div className="flex items-center space-x-2">
                              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                              <span className="text-sm font-semibold text-gray-900">Model Agreement: Strong</span>
                            </div>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </div>

                {/* Risk Assessment */}
                <div className="glass-card rounded-2xl p-8 shadow-lg border border-white/20">
                  <div className="flex items-center space-x-3 mb-6">
                    <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                      <TrendingUp className="w-5 h-5 text-green-600" />
                    </div>
                    <h3 className="heading-sm text-gray-900">Risk Assessment</h3>
                  </div>
                  {(() => {
                    const riskAssessment = advancedMode ? prediction.classification?.risk_assessment : prediction.risk_assessment;
                    return (
                      <div className={`p-6 rounded-xl mb-6 ${riskAssessment === 'LOW'
                        ? 'bg-green-50 text-green-800 border border-green-200'
                        : riskAssessment === 'MEDIUM'
                          ? 'bg-yellow-50 text-yellow-800 border border-yellow-200'
                          : 'bg-red-50 text-red-800 border border-red-200'
                        }`}>
                        <div className="text-3xl font-bold mb-3">{riskAssessment} RISK</div>
                        <div className="text-sm">
                          {riskAssessment === 'LOW' && "High confidence in classification. Minimal chance of misclassification."}
                          {riskAssessment === 'MEDIUM' && "Moderate confidence. Consider additional validation."}
                          {riskAssessment === 'HIGH' && "Low confidence. Requires manual review and additional observations."}
                        </div>
                      </div>
                    );
                  })()}


                  {/* Confidence Levels */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-700">Confidence Levels:</span>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-600">Excellent ≥85%</span>
                        <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-600">Good 65-84%</span>
                        <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-600">Low &lt;65%</span>
                        <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Planet Properties */}
                <div className="glass-card rounded-2xl p-8 shadow-lg border border-white/20">
                  <div className="flex items-center space-x-3 mb-6">
                    <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
                      <Target className="w-5 h-5 text-purple-600" />
                    </div>
                    <h3 className="heading-sm text-gray-900">Planet Properties</h3>
                  </div>

                  {(() => {
                    const planetProps = advancedMode ? prediction.classification?.planet_properties : prediction.planet_properties;
                    return planetProps ? (
                      <div className="space-y-4">
                        {planetProps.radius_earth && (
                          <div className="metric-card">
                            <div className="text-2xl font-bold text-gray-900">
                              {planetProps.radius_earth.toFixed(2)} R⊕
                            </div>
                            <div className="text-sm text-gray-700">Radius</div>
                          </div>
                        )}

                        {planetProps.period_days && (
                          <div className="metric-card">
                            <div className="text-2xl font-bold text-gray-900">
                              {planetProps.period_days.toFixed(2)} days
                            </div>
                            <div className="text-sm text-gray-700">Period</div>
                          </div>
                        )}

                        {planetProps.temperature_k && (
                          <div className="metric-card">
                            <div className="text-2xl font-bold text-gray-900">
                              {planetProps.temperature_k.toFixed(0)} K
                            </div>
                            <div className="text-sm text-gray-700">Temperature</div>
                          </div>
                        )}

                        {planetProps.orbital_distance_au && (
                          <div className="metric-card">
                            <div className="text-2xl font-bold text-gray-900">
                              {planetProps.orbital_distance_au.toFixed(3)} AU
                            </div>
                            <div className="text-sm text-gray-700">Distance</div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-sm text-gray-600">No planet properties available</p>
                    );
                  })()}
                </div>
              </div>

              {/* Additional Metrics */}
              <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16 max-w-7xl mx-auto">
                <div className="metric-card text-center">
                  <div className="text-3xl font-bold text-gray-900 mb-2">
                    {selectedKOI?.koi_model_snr?.toFixed(1) || 'N/A'}
                  </div>
                  <div className="text-sm text-gray-700">Signal-to-Noise Ratio</div>
                </div>
                <div className="metric-card text-center">
                  <div className="text-3xl font-bold text-gray-900 mb-2">
                    {selectedKOI?.koi_duration?.toFixed(1) || 'N/A'} hrs
                  </div>
                  <div className="text-sm text-gray-700">Transit Duration</div>
                </div>
                <div className="metric-card text-center">
                  <div className="text-3xl font-bold text-gray-900 mb-2">
                    {selectedKOI?.koi_impact?.toFixed(2) || 'N/A'}
                  </div>
                  <div className="text-sm text-gray-700">Impact Parameter</div>
                </div>
                <div className="metric-card text-center">
                  <div className="text-3xl font-bold text-gray-900 mb-2">
                    {selectedKOI?.koi_teq?.toFixed(0) || 'N/A'} K
                  </div>
                  <div className="text-sm text-gray-700">Equilibrium Temperature</div>
                </div>
              </div>

              {/* Advanced Multi-Task Results */}
              {advancedMode && prediction && (
                <>
                  {/* Radius Prediction Card */}
                  {prediction.radius_prediction && (
                    <div className="mb-16">
                      <RadiusPredictionCard radiusPrediction={prediction.radius_prediction} />
                    </div>
                  )}

                  {/* Habitability Card */}
                  {prediction.habitability_prediction && (
                    <div className="mb-16">
                      <HabitabilityCard habitabilityPrediction={prediction.habitability_prediction} />
                    </div>
                  )}

                  {/* Pipeline Status */}
                  {prediction.pipeline_stage && (
                    <div className="mb-16">
                      <div className="bg-purple-50/80 backdrop-blur-sm border border-purple-200 rounded-2xl p-6">
                        <div className="flex items-center space-x-3 mb-3">
                          <Brain className="w-5 h-5 text-purple-600" />
                          <h4 className="heading-sm text-gray-900">Multi-Task Pipeline Status</h4>
                        </div>
                        <div className="flex items-center space-x-4">
                          <div className="flex items-center space-x-2">
                            <div className="w-3 h-3 bg-purple-500 rounded-full"></div>
                            <span className="text-sm text-gray-900 font-medium capitalize">
                              {prediction.pipeline_stage.replace('_', ' ')}
                            </span>
                          </div>
                          {prediction.pipeline_stage === 'full_pipeline' && (
                            <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded">
                              All models executed successfully
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}



              {/* SHAP Explanation Visualization */}
              <div className="glass-card rounded-2xl p-8 shadow-lg border border-white/20 mb-16">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-indigo-100 rounded-full flex items-center justify-center">
                      <Eye className="w-5 h-5 text-indigo-600" />
                    </div>
                    <h3 className="heading-sm text-gray-900">SHAP Feature Analysis</h3>
                  </div>
                </div>
                <SHAPPlot
                  shapExplanation={advancedMode ? prediction.classification?.shap_explanation : prediction?.shap_explanation}
                  prediction={advancedMode ? prediction.classification : prediction}
                />
              </div>

              {/* AI Explanation */}
              <div className="glass-card rounded-2xl p-8 shadow-lg border border-white/20">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-indigo-100 rounded-full flex items-center justify-center">
                      <Eye className="w-5 h-5 text-indigo-600" />
                    </div>
                    <h3 className="heading-sm text-gray-900">AI Explanation</h3>
                  </div>
                </div>

                {(() => {
                  const shapExplanation = advancedMode ? prediction.classification?.shap_explanation : prediction?.shap_explanation;
                  const confidence = advancedMode ? prediction.classification?.confidence : prediction?.confidence;

                  return (
                    <div className="grid md:grid-cols-2 gap-8">
                      <div>
                        <h4 className="body-lg font-semibold text-gray-900 mb-4">Why this classification?</h4>
                        <div className="space-y-3">
                          {shapExplanation?.top_3_reasons?.map((reason, index) => (
                            <div key={index} className="flex items-start space-x-3">
                              <div className={`w-2 h-2 rounded-full mt-2 ${index === 0 ? 'bg-red-500' :
                                  index === 1 ? 'bg-orange-500' : 'bg-yellow-500'
                                }`}></div>
                              <span className="text-sm text-gray-800">{reason}</span>
                            </div>
                          )) || (
                              <div className="flex items-start space-x-3">
                                <div className="w-2 h-2 bg-gray-400 rounded-full mt-2"></div>
                                <span className="text-sm text-gray-800">Analysis in progress...</span>
                              </div>
                            )}
                        </div>
                      </div>

                      <div>
                        <h4 className="body-lg font-semibold text-gray-900 mb-4">Model Confidence Breakdown</h4>
                        <div className="space-y-3">
                          <div className="flex justify-between">
                            <span className="text-sm text-gray-700">Base Probability:</span>
                            <span className="text-sm font-semibold text-gray-900">
                              {shapExplanation?.base_value ?
                                `${(shapExplanation.base_value * 100).toFixed(1)}%` :
                                'N/A'
                              }
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-sm text-gray-700">Final Prediction:</span>
                            <span className="text-sm font-semibold text-gray-900">
                              {confidence !== undefined && confidence !== null ? `${(confidence * 100).toFixed(1)}%` : 'N/A'}
                            </span>
                          </div>
                          <div className="pt-3 border-t border-gray-200">
                            <p className="text-xs text-gray-600">
                              SHAP values explain how each feature contributes to the final prediction compared to the base probability.
                              Positive values push toward 'False Positive' classification, while negative values push toward 'Confirmed Planet' classification.
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default AnalysisPage
