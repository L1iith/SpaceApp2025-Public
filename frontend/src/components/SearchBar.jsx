import React, { useState } from 'react'
import { Search, Loader2 } from 'lucide-react'

const SearchBar = ({ onSearch, loading }) => {
  const [query, setQuery] = useState('')

  const handleSubmit = (e) => {
    e.preventDefault()
    if (query.trim() && !loading) {
      onSearch(query.trim())
    }
  }

  const handleInputChange = (e) => {
    setQuery(e.target.value)
  }

  // Example KOI IDs for quick testing
  const exampleKOIs = [
    'K00752.01',
    'K00753.01', 
    'K00754.01',
    'K00755.01'
  ]

  const handleExampleClick = (koiId) => {
    setQuery(koiId)
    if (!loading) {
      onSearch(koiId)
    }
  }

  return (
    <div className="max-w-6xl mx-auto">
      <form onSubmit={handleSubmit} className="space-y-12">
        <div>
          <label htmlFor="koi-search" className="block apple-subheading text-nasa-gray-700 mb-8">
            KOI ID
          </label>
          <div className="relative">
            <input
              id="koi-search"
              type="text"
              value={query}
              onChange={handleInputChange}
              placeholder="Enter KOI ID (e.g., K00752.01)"
              className="input-field w-full pl-20 pr-12"
              disabled={loading}
            />
            <Search className="absolute left-8 top-1/2 transform -translate-y-1/2 w-8 h-8 text-nasa-gray-400" />
          </div>
        </div>

        <button
          type="submit"
          disabled={!query.trim() || loading}
          className="btn-primary w-full flex items-center justify-center space-x-6 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? (
            <>
              <Loader2 className="w-8 h-8 animate-spin" />
              <span>Analyzing...</span>
            </>
          ) : (
            <>
              <Search className="w-8 h-8" />
              <span>Analyze KOI</span>
            </>
          )}
        </button>
      </form>

      <div className="mt-20">
        <p className="apple-text font-semibold text-nasa-gray-700 mb-8 text-center">Try these examples:</p>
        <div className="flex flex-wrap gap-6 justify-center">
          {exampleKOIs.map((koiId) => (
            <button
              key={koiId}
              onClick={() => handleExampleClick(koiId)}
              disabled={loading}
              className="btn-secondary disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {koiId}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-24 p-16 bg-nasa-blue/5 border border-nasa-blue/20 rounded-3xl">
        <h3 className="font-bold text-nasa-blue mb-8 apple-subheading">What is a KOI?</h3>
        <p className="apple-text text-nasa-gray-600">
          Kepler Objects of Interest are astronomical targets identified by the Kepler Space Telescope 
          that show potential signs of planetary transits. Our AI helps distinguish between real 
          exoplanets and false positives using advanced machine learning techniques.
        </p>
      </div>
    </div>
  )
}

export default SearchBar