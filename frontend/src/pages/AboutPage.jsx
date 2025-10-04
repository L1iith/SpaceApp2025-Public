import React from 'react'
import { Brain, Target, BarChart3, Zap, Users, Award, Sparkles, Search, Database, Cpu } from 'lucide-react'
import useModelStats from '../hooks/useModelStats'

const AboutPage = () => {
  const { stats: modelStats, error: statsError } = useModelStats()

  const formatPercent = (value) =>
    value !== undefined && value !== null ? `${(value * 100).toFixed(2)}%` : '—'

  const features = [
    {
      icon: <Brain className="w-6 h-6" />,
      title: "Advanced AI Models",
      description: "XGBoost gradient boosting combined with CNN deep learning for maximum accuracy"
    },
    {
      icon: <BarChart3 className="w-6 h-6" />,
      title: "SHAP Explanations",
      description: "Transparent AI decisions with detailed feature importance analysis"
    },
    {
      icon: <Target className="w-6 h-6" />,
      title: "High Precision",
      description: modelStats
        ? `${formatPercent(modelStats.accuracy)} accuracy on the latest validation set`
        : "Accuracy metrics are exposed via the live API"
    },
    {
      icon: <Zap className="w-6 h-6" />,
      title: "Fast Processing",
      description: "Real-time analysis with results in under 2 seconds"
    }
  ]

  const technologies = [
    {
      icon: <Cpu className="w-8 h-8" />,
      title: "XGBoost Ensemble",
      description: "Gradient boosting algorithm analyzing 21 engineered features from KOI catalog data",
      iconBg: 'rgba(25, 122, 207, 0.1)',
      iconColor: '#197ACF'
    },
    {
      icon: <Brain className="w-8 h-8" />,
      title: "Convolutional Neural Networks",
      description: "Deep learning model processing phase-folded light curve time series data",
      iconBg: 'rgba(253, 184, 30, 0.1)',
      iconColor: '#FDB81E'
    },
    {
      icon: <Database className="w-8 h-8" />,
      title: "Multi-Task Learning",
      description: "Unified model predicting classification, planetary radius, and habitability scores",
      iconBg: 'rgba(25, 122, 207, 0.1)',
      iconColor: '#197ACF'
    },
    {
      icon: <BarChart3 className="w-8 h-8" />,
      title: "SHAP Explainability",
      description: "Shapley Additive Explanations providing transparent AI decision reasoning",
      iconBg: 'rgba(253, 184, 30, 0.1)',
      iconColor: '#FDB81E'
    }
  ]

  const team = [
    {
      name: "AI Research Team",
      role: "Machine Learning Engineers",
      description: "Specialized in exoplanet detection and classification algorithms",
      icon: <Brain className="w-8 h-8" />
    },
    {
      name: "Data Scientists",
      role: "Astronomical Data Analysis",
      description: "Expertise in Kepler mission data and light curve analysis",
      icon: <Search className="w-8 h-8" />
    },
    {
      name: "Software Engineers",
      role: "Full-Stack Development",
      description: "Building scalable systems for astronomical data processing",
      icon: <Database className="w-8 h-8" />
    }
  ]

  return (
    <div className="min-h-screen">
      {/* Abstract background elements */}
      <div className="abstract-circle w-96 h-96 -top-48 -left-48"></div>
      <div className="abstract-circle w-80 h-80 -bottom-32 -right-32"></div>

      {/* Hero Section */}
      <section className="section-padding relative overflow-hidden">
        <div className="section-container text-center relative z-10">
          <div className="inline-flex items-center space-x-2 px-4 py-2 rounded-full mb-8" style={{backgroundColor: 'rgba(25, 122, 207, 0.1)'}}>
            <Sparkles className="w-4 h-4" style={{color: '#197ACF'}} />
            <span className="text-sm font-medium" style={{color: '#162748'}}>About KeplerAI</span>
          </div>
          
          <h1 className="heading-xl mb-6 max-w-4xl mx-auto" style={{color: '#162748'}}>
            Revolutionizing Exoplanet Discovery with AI
          </h1>
          
          <p className="body-lg max-w-3xl mx-auto leading-relaxed" style={{color: '#197ACF'}}>
            KeplerAI is a cutting-edge machine learning system designed to accurately classify 
            Kepler Objects of Interest, distinguishing confirmed exoplanets from false positives 
            with unprecedented precision and transparency.
          </p>
        </div>
      </section>

      {/* Stats Section */}
      <section className="section-padding">
        <div className="section-container">
          <div className="glass-card rounded-3xl p-12 max-w-4xl mx-auto shadow-xl border border-white/20">
            {statsError && (
              <div className="text-center mb-8">
                <p className="text-orange-600 body-md">
                  {statsError.message || 'Model metrics are currently unavailable.'}
                </p>
              </div>
            )}
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
              <div className="text-center">
                <div className="text-4xl font-bold mb-2" style={{color: '#FDB81E'}}>
                  {modelStats?.total_predictions
                    ? modelStats.total_predictions.toLocaleString()
                    : '—'}
                </div>
                <div style={{color: '#197ACF'}}>KOIs Analyzed</div>
              </div>
              <div className="text-center">
                <div className="text-4xl font-bold mb-2" style={{color: '#FDB81E'}}>
                  {formatPercent(modelStats?.accuracy)}
                </div>
                <div style={{color: '#197ACF'}}>Accuracy Rate</div>
              </div>
              <div className="text-center">
                <div className="text-4xl font-bold mb-2" style={{color: '#FDB81E'}}>
                  {formatPercent(modelStats?.precision)}
                </div>
                <div style={{color: '#197ACF'}}>Precision</div>
              </div>
              <div className="text-center">
                <div className="text-4xl font-bold mb-2" style={{color: '#FDB81E'}}>
                  {formatPercent(modelStats?.recall)}
                </div>
                <div style={{color: '#197ACF'}}>Recall</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Mission Section */}
      <section className="section-padding" style={{backgroundColor: 'rgba(246, 244, 247, 0.5)'}}>
        <div className="section-container">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div className="animate-fade-in">
              <h2 className="heading-lg mb-6" style={{color: '#162748'}}>
                Our Mission
              </h2>
              <div className="space-y-6">
                <p className="body-lg leading-relaxed" style={{color: '#197ACF'}}>
                  The Kepler Space Telescope has identified thousands of potential exoplanets, 
                  but distinguishing real planetary signals from false positives remains a 
                  significant challenge in modern astronomy.
                </p>
                <p className="body-lg leading-relaxed" style={{color: '#197ACF'}}>
                  KeplerAI addresses this critical need with state-of-the-art machine learning, 
                  combining ensemble models with explainable AI to provide astronomers with 
                  reliable, transparent classifications.
                </p>
                <p className="body-lg leading-relaxed" style={{color: '#197ACF'}}>
                  Our goal is to accelerate exoplanet discovery by reducing the time and 
                  resources needed to validate potential planets, enabling faster scientific 
                  breakthroughs in our understanding of the cosmos.
                </p>
              </div>
            </div>
            
            <div className="animate-fade-in" style={{animationDelay: '0.2s'}}>
              <div className="glass-card rounded-2xl p-8 border border-white/20">
                <div className="grid grid-cols-2 gap-6">
                  {features.map((feature, index) => (
                    <div key={index} className="text-center">
                      <div className="inline-flex p-3 rounded-xl mb-4" style={{backgroundColor: 'rgba(25, 122, 207, 0.1)', color: '#197ACF'}}>
                        {feature.icon}
                      </div>
                      <h3 className="heading-sm mb-2 text-sm" style={{color: '#162748'}}>
                        {feature.title}
                      </h3>
                      <p className="text-xs leading-relaxed" style={{color: '#197ACF'}}>
                        {feature.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Technology Stack Section */}
      <section className="section-padding">
        <div className="section-container">
          <div className="text-center mb-16">
            <h2 className="heading-lg mb-4" style={{color: '#162748'}}>Advanced Technology Stack</h2>
            <p className="body-lg max-w-2xl mx-auto" style={{color: '#197ACF'}}>
              Our AI system combines multiple cutting-edge technologies to achieve 
              unprecedented accuracy in exoplanet classification.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8 mb-16">
            {technologies.map((tech, index) => (
              <div 
                key={index} 
                className="feature-card text-left animate-fade-in" 
                style={{animationDelay: `${index * 0.1}s`}}
              >
                <div className="inline-flex p-4 rounded-2xl mb-6" style={{backgroundColor: tech.iconBg}}>
                  <div style={{color: tech.iconColor}}>{tech.icon}</div>
                </div>
                <h3 className="heading-sm mb-4" style={{color: '#162748'}}>{tech.title}</h3>
                <p className="body-md" style={{color: '#197ACF'}}>{tech.description}</p>
              </div>
            ))}
          </div>

          {/* Architecture Diagram */}
          <div className="glass-card rounded-2xl p-8 border border-white/20">
            <h3 className="heading-sm text-center mb-8" style={{color: '#162748'}}>AI Pipeline Architecture</h3>
            <div className="grid md:grid-cols-3 gap-8 items-center">
              <div className="text-center">
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4" style={{backgroundColor: '#197ACF'}}>
                  <Database className="w-8 h-8" style={{color: '#F6F4F7'}} />
                </div>
                <h4 className="font-semibold mb-2" style={{color: '#162748'}}>Data Input</h4>
                <p className="text-sm" style={{color: '#197ACF'}}>Kepler catalog features + light curves</p>
              </div>
              
              <div className="text-center">
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4" style={{backgroundColor: '#FDB81E'}}>
                  <Brain className="w-8 h-8" style={{color: '#162748'}} />
                </div>
                <h4 className="font-semibold mb-2" style={{color: '#162748'}}>AI Processing</h4>
                <p className="text-sm" style={{color: '#197ACF'}}>XGBoost + CNN ensemble models</p>
              </div>
              
              <div className="text-center">
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4" style={{backgroundColor: '#197ACF'}}>
                  <Target className="w-8 h-8" style={{color: '#F6F4F7'}} />
                </div>
                <h4 className="font-semibold mb-2" style={{color: '#162748'}}>Results</h4>
                <p className="text-sm" style={{color: '#197ACF'}}>Classification + explanations</p>
              </div>
            </div>
          </div>
        </div>
      </section>
      
      {/* Impact Section */}
      <section className="section-padding">
        <div className="section-container">
          <div className="glass-card rounded-3xl p-12 text-center shadow-xl border border-white/20">
            <div className="inline-flex items-center space-x-2 px-4 py-2 rounded-full mb-8" style={{backgroundColor: 'rgba(253, 184, 30, 0.1)'}}>
              <Award className="w-4 h-4" style={{color: '#FDB81E'}} />
              <span className="text-sm font-medium" style={{color: '#162748'}}>Scientific Impact</span>
            </div>
            
            <h2 className="heading-lg mb-6" style={{color: '#162748'}}>
              Accelerating Exoplanet Discovery
            </h2>
            
            <p className="body-lg max-w-3xl mx-auto leading-relaxed mb-8" style={{color: '#197ACF'}}>
              KeplerAI is designed to revolutionize exoplanet research by providing astronomers 
              with reliable, AI-powered classifications. Our system reduces validation time from 
              weeks to seconds, enabling faster scientific breakthroughs in our quest to understand 
              planetary systems beyond our solar system.
            </p>
            
            <div className="inline-flex items-center space-x-3 font-semibold" style={{color: '#FDB81E'}}>
              <Award className="w-6 h-6" />
              <span>NASA Space Apps Challenge 2025</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

export default AboutPage
