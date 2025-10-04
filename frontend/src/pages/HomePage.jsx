import React from 'react'
import { Link } from 'react-router-dom'
import { Search, Sparkles, Brain, Target, ArrowRight, Zap, Shield, TrendingUp } from 'lucide-react'
import useModelStats from '../hooks/useModelStats'

const HomePage = () => {
  const { stats: modelStats, error: statsError } = useModelStats()

  const features = [
    {
      icon: <Brain className="w-6 h-6" />,
      title: "AI-Powered Analysis",
      description: "Advanced XGBoost + CNN ensemble for accurate exoplanet classification"
    },
    {
      icon: <Sparkles className="w-6 h-6" />,
      title: "SHAP Explanations",
      description: "Understand why our AI makes specific predictions with detailed explanations"
    },
    {
      icon: <Target className="w-6 h-6" />,
      title: "Data-Driven Confidence",
      description: "Performance metrics sourced from the latest training run"
    }
  ]

  const recentArticles = [
    {
      category: "Discovery",
      title: "Advanced Multi-Task Learning for Exoplanet Analysis",
      excerpt: "Our latest model predicts both classification and planetary radius with high accuracy...",
      tag: "Machine Learning"
    },
    {
      category: "Research",
      title: "Understanding SHAP Feature Importance",
      excerpt: "Deep dive into how SHAP values help explain model predictions for KOI classification...",
      tag: "Explainability"
    },
    {
      category: "Technology",
      title: "Ensemble Methods in Astronomy",
      excerpt: "Combining traditional features with deep learning on light curves produces superior results...",
      tag: "AI Models"
    }
  ]

  const stats = modelStats
    ? [
        {
          label: 'KOIs Analyzed',
          value: modelStats.total_predictions
            ? modelStats.total_predictions.toLocaleString()
            : 'N/A',
          icon: <TrendingUp className="w-5 h-5" />
        },
        {
          label: 'Accuracy',
          value: `${(modelStats.accuracy * 100).toFixed(1)}%`,
          icon: <Target className="w-5 h-5" />
        },
        {
          label: 'Precision',
          value: `${(modelStats.precision * 100).toFixed(1)}%`,
          icon: <Shield className="w-5 h-5" />
        },
        {
          label: 'Recall',
          value: `${(modelStats.recall * 100).toFixed(1)}%`,
          icon: <Zap className="w-5 h-5" />
        }
      ]
    : [
        { label: 'KOIs Analyzed', value: '—', icon: <TrendingUp className="w-5 h-5" /> },
        { label: 'Accuracy', value: '—', icon: <Target className="w-5 h-5" /> },
        { label: 'Precision', value: '—', icon: <Shield className="w-5 h-5" /> },
        { label: 'Recall', value: '—', icon: <Zap className="w-5 h-5" /> }
      ]

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="section-padding relative overflow-hidden">
        {/* Abstract background shapes */}
        <div className="abstract-circle"></div>
        <div className="abstract-circle"></div>

        <div className="section-container relative z-10">
          <div className="grid lg:grid-cols-2 gap-12 items-start">
            {/* Left Column */}
            <div className="space-y-8 animate-fade-in">
              {/* Badge with Sparkles icon */}
          <div className="inline-flex items-center space-x-2 px-4 py-2 rounded-full" style={{backgroundColor: 'rgba(25, 122, 207, 0.1)'}}>
            <Sparkles className="w-4 h-4" style={{color: '#197ACF'}} />
            <span className="text-sm font-medium" style={{color: '#162748'}}>Powered by AI</span>
          </div>              {/* Heading */}
              <h1 className="heading-xl">
                Discover Exoplanets with AI-Powered Analysis
              </h1>

              {/* Description */}
                        <p className="body-lg max-w-2xl mx-auto" style={{color: '#197ACF'}}>
            KeplerAI uses advanced machine learning to classify Kepler Objects of Interest, 
            distinguishing confirmed exoplanets from false positives with unprecedented accuracy.
          </p>

              {/* Two Buttons */}
              <div className="flex flex-col sm:flex-row gap-4">
                            <Link to="/analyze" className="inline-flex items-center space-x-2 font-semibold py-3 px-8 rounded-full transition-all duration-300 hover:scale-105 shadow-md hover:shadow-lg text-white"
                  style={{backgroundColor: '#197ACF'}}
                  onMouseEnter={(e) => e.target.style.backgroundColor = '#162748'}
                  onMouseLeave={(e) => e.target.style.backgroundColor = '#197ACF'}>
              <Search className="w-5 h-5" />
              <span>Start Analysis</span>
              <ArrowRight className="w-5 h-5" />
            </Link>
            <Link to="/about" className="inline-flex items-center justify-center space-x-2 bg-white/80 backdrop-blur-sm font-semibold py-3 px-8 rounded-full transition-all duration-300 shadow-sm hover:shadow-md"
                  style={{color: '#162748', border: `1px solid #197ACF`}}
                  onMouseEnter={(e) => {e.target.style.backgroundColor = 'white'; e.target.style.borderColor = '#162748'}}
                  onMouseLeave={(e) => {e.target.style.backgroundColor = 'rgba(255, 255, 255, 0.8)'; e.target.style.borderColor = '#197ACF'}}>
              <span>Learn More</span>
            </Link>
              </div>

              {/* 2x2 Stats Grid */}
              <div className="grid grid-cols-2 gap-4 pt-8">
                {stats.map((stat, index) => (
                  <div key={index} className="glass-card p-6">
                    <div className="flex items-center space-x-3 mb-2">
                      <div className="p-2 rounded-lg" style={{backgroundColor: 'rgba(25, 122, 207, 0.1)', color: '#197ACF'}}>
                        {stat.icon}
                      </div>
                    </div>
                    <div className="text-2xl font-bold" style={{color: '#162748'}}>{stat.value}</div>
                    <div className="text-sm" style={{color: '#197ACF'}}>{stat.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Column */}
            <div className="space-y-6 animate-fade-in" style={{animationDelay: '0.2s'}}>
              <h2 className="heading-sm" style={{color: '#162748'}}>Recent Insights</h2>

              {/* 3 Article Cards */}
              <div className="space-y-4">
                {recentArticles.map((article, index) => (
                  <div key={index} className="glass-card-hover p-6">
                    <div className="flex items-start justify-between mb-3">
                      <span className="text-xs font-semibold uppercase tracking-wide" style={{color: '#197ACF'}}>
                        {article.category}
                      </span>
                      <span className="px-3 py-1 text-xs font-medium rounded-full" style={{backgroundColor: 'rgba(253, 184, 30, 0.1)', color: '#162748'}}>
                        {article.tag}
                      </span>
                    </div>
                    <h3 className="font-semibold mb-2 text-lg" style={{color: '#162748'}}>
                      {article.title}
                    </h3>
                    <p className="text-sm line-clamp-2" style={{color: '#197ACF'}}>
                      {article.excerpt}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="section-padding" style={{backgroundColor: 'rgba(246, 244, 247, 0.5)'}}>
        <div className="section-container">
          <div className="text-center mb-16">
            <h2 className="heading-lg mb-4" style={{color: '#162748'}}>Powered by Advanced AI</h2>
            <p className="body-lg max-w-2xl mx-auto" style={{color: '#197ACF'}}>
              Our ensemble model combines traditional machine learning with deep neural networks
              for unparalleled accuracy in exoplanet classification.
            </p>
          </div>

          {/* 3-Column Feature Grid */}
          <div className="grid md:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <div
                key={index}
                className="feature-card text-center animate-fade-in"
                style={{animationDelay: `${index * 0.1}s`}}
              >
                <div className="inline-flex p-4 rounded-2xl mb-6" style={{backgroundColor: 'rgba(25, 122, 207, 0.1)'}}>
                  <div style={{color: '#197ACF'}}>{feature.icon}</div>
                </div>
                <h3 className="heading-sm mb-4" style={{color: '#162748'}}>{feature.title}</h3>
                <p className="body-md" style={{color: '#197ACF'}}>{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="section-padding">
        <div className="section-container">
          <div className="text-center mb-16">
            <h2 className="heading-lg mb-4" style={{color: '#162748'}}>How It Works</h2>
            <p className="body-lg max-w-2xl mx-auto" style={{color: '#197ACF'}}>
              Three simple steps to analyze Kepler Objects of Interest
            </p>
          </div>

          {/* 3-Column Steps Grid */}
          <div className="grid md:grid-cols-3 gap-12">
            <div className="text-center animate-fade-in" style={{animationDelay: '0s'}}>
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl text-2xl font-bold mb-6 shadow-lg" style={{backgroundColor: '#197ACF', color: '#F6F4F7'}}>
                1
              </div>
              <h3 className="heading-sm mb-4" style={{color: '#162748'}}>Enter KOI ID</h3>
              <p className="body-md" style={{color: '#197ACF'}}>Input a Kepler Object of Interest identifier to begin analysis</p>
            </div>

            <div className="text-center animate-fade-in" style={{animationDelay: '0.15s'}}>
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl text-2xl font-bold mb-6 shadow-lg" style={{backgroundColor: '#FDB81E', color: '#162748'}}>
                2
              </div>
              <h3 className="heading-sm mb-4" style={{color: '#162748'}}>AI Processing</h3>
              <p className="body-md" style={{color: '#197ACF'}}>Our ensemble model analyzes light curves and planetary parameters</p>
            </div>

            <div className="text-center animate-fade-in" style={{animationDelay: '0.3s'}}>
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl text-2xl font-bold mb-6 shadow-lg" style={{backgroundColor: '#197ACF', color: '#F6F4F7'}}>
                3
              </div>
              <h3 className="heading-sm mb-4" style={{color: '#162748'}}>Get Results</h3>
              <p className="body-md" style={{color: '#197ACF'}}>Receive detailed predictions with confidence scores and explanations</p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="section-padding">
        <div className="section-container">
          <div className="glass-card p-12 text-center">
            <h2 className="heading-lg mb-6" style={{color: '#162748'}}>Ready to Discover Exoplanets?</h2>
            <p className="body-lg mb-8 max-w-2xl mx-auto" style={{color: '#197ACF'}}>
              Start analyzing Kepler Objects of Interest with our AI-powered platform
            </p>
            <Link to="/analyze" className="btn-primary inline-flex items-center space-x-2">
              <Search className="w-5 h-5" />
              <span>Begin Analysis</span>
              <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}

export default HomePage
