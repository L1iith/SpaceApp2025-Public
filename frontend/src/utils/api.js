import axios from 'axios'

// Configure axios instance
const api = axios.create({
  baseURL: '/api',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Add request interceptor for logging
api.interceptors.request.use(
  (config) => {
    console.log(`API Request: ${config.method?.toUpperCase()} ${config.url}`)
    return config
  },
  (error) => {
    console.error('API Request Error:', error)
    return Promise.reject(error)
  }
)

// Add response interceptor for error handling
api.interceptors.response.use(
  (response) => {
    console.log(`API Response: ${response.status} ${response.config.url}`)
    return response
  },
  (error) => {
    console.error('API Response Error:', error.response?.data || error.message)
    
    if (error.response?.status === 500) {
      throw new Error('Server error. Please try again later.')
    }
    
    if (error.response?.status === 404) {
      throw new Error('KOI not found.')
    }
    
    throw new Error(error.response?.data?.detail || error.message || 'API request failed')
  }
)

/**
 * Make prediction for a single KOI
 */
export const predictKOI = async (requestData) => {
  try {
    const response = await api.post('/predict', requestData)
    return response.data
  } catch (error) {
    console.error('Prediction error:', error)
    throw error
  }
}

/**
 * Make multi-task prediction for a single KOI (Classification + Radius + Habitability)
 */
export const predictMultiTask = async (requestData) => {
  try {
    const response = await api.post('/predict/multi-task', requestData)
    return response.data
  } catch (error) {
    console.error('Multi-task prediction error:', error)
    throw error
  }
}

/**
 * Make batch predictions for multiple KOIs
 */
export const predictBatch = async (koiIds, explain = false) => {
  try {
    const response = await api.post('/batch', {
      koi_ids: koiIds,
      explain
    })
    return response.data
  } catch (error) {
    console.error('Batch prediction error:', error)
    throw error
  }
}

/**
 * Get detailed SHAP explanation for a KOI
 */
export const getExplanation = async (koiId) => {
  try {
    const response = await api.get(`/explain/${koiId}`)
    return response.data
  } catch (error) {
    console.error('Explanation error:', error)
    throw error
  }
}

/**
 * Get light curve data for a KOI
 */
export const getLightCurve = async (koiId, phaseFolded = true) => {
  try {
    const response = await api.get(`/lightcurve/${koiId}`, {
      params: { phase_folded: phaseFolded }
    })
    return response.data
  } catch (error) {
    console.error('Light curve error:', error)
    throw error
  }
}

/**
 * Get raw (non-phase-folded) light curve data
 */
export const getRawLightCurve = async (koiId) => {
  try {
    const response = await api.get(`/lightcurve/${koiId}/raw`)
    return response.data
  } catch (error) {
    console.error('Raw light curve error:', error)
    throw error
  }
}

/**
 * Get model performance statistics
 */
export const getModelStats = async () => {
  try {
    const response = await api.get('/stats')
    return response.data
  } catch (error) {
    console.error('Model stats error:', error)
    throw error
  }
}

/**
 * Check API health
 */
export const checkHealth = async () => {
  try {
    const response = await api.get('/health')
    return response.data
  } catch (error) {
    console.error('Health check error:', error)
    throw error
  }
}

/**
 * Get real KOI data by ID
 */
export const getKOIData = async (koiId) => {
  try {
    const response = await api.get(`/koi/${koiId}`)
    return response.data
  } catch (error) {
    console.error('KOI data error:', error)
    throw error
  }
}

/**
 * Search KOIs with filters
 */
export const searchKOIs = async (limit = 10, disposition = null) => {
  try {
    const params = { limit }
    if (disposition) {
      params.disposition = disposition
    }
    const response = await api.get('/kois/search', { params })
    return response.data
  } catch (error) {
    console.error('KOI search error:', error)
    throw error
  }
}

/**
 * Get KOI database statistics
 */
export const getKOIStats = async () => {
  try {
    const response = await api.get('/kois/stats')
    return response.data
  } catch (error) {
    console.error('KOI stats error:', error)
    throw error
  }
}

/**
 * Legacy function for backward compatibility
 */
export const searchKOI = async (query) => {
  try {
    // Try to get real KOI data first
    const koiData = await getKOIData(query)
    return [koiData]
  } catch (error) {
    // If not found, return empty array
    console.warn(`KOI ${query} not found:`, error.message)
    return []
  }
}

/**
 * Chat with AI assistant
 */
export const chatWithAI = async (requestData) => {
  try {
    const response = await api.post('/chat', requestData)
    return response.data
  } catch (error) {
    console.error('Chat error:', error)
    throw error
  }
}

export default api