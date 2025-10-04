import { useEffect, useState } from 'react'
import { getModelStats } from '../utils/api'

let cachedStats = null
let cachedError = null
let inFlight = null

export const useModelStats = () => {
  const [stats, setStats] = useState(cachedStats)
  const [error, setError] = useState(cachedError)
  const [loading, setLoading] = useState(!cachedStats && !cachedError)

  useEffect(() => {
    let isMounted = true

    const handleSuccess = (data) => {
      if (!isMounted) return
      cachedStats = data
      setStats(data)
      setLoading(false)
    }

    const handleError = (err) => {
      if (!isMounted) return
      cachedError = err
      setError(err)
      setLoading(false)
    }

    if (cachedStats || cachedError) {
      setLoading(false)
      return () => {
        isMounted = false
      }
    }

    if (!inFlight) {
      inFlight = getModelStats()
        .then((data) => {
          inFlight = null
          return data
        })
        .catch((err) => {
          inFlight = null
          throw err
        })
    }

    inFlight
      .then(handleSuccess)
      .catch(handleError)

    return () => {
      isMounted = false
    }
  }, [])

  return {
    stats,
    loading,
    error,
  }
}

export default useModelStats
