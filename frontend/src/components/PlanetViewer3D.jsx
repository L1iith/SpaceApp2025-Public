import React, { useRef, useEffect, useState, Suspense } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Sphere, Text, Html } from '@react-three/drei'
import { Play, Pause, RotateCcw, Settings, Info } from 'lucide-react'
import * as THREE from 'three'

// Error boundary for Three.js
class ThreeErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error('Three.js Error:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-96 w-full rounded-lg bg-slate-800 flex items-center justify-center">
          <div className="text-center text-slate-300">
            <div className="text-2xl mb-2">⚠️</div>
            <div className="text-sm">3D visualization unavailable</div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

// Star component
const Star = ({ radius = 1, temperature = 5778 }) => {
  const meshRef = useRef()
  
  // Get star color based on temperature
  const getStarColor = (temp) => {
    if (temp < 3500) return '#ff6b47' // Red dwarf
    if (temp < 5000) return '#ffb347' // Orange dwarf  
    if (temp < 6000) return '#fff2e6' // Yellow dwarf (Sun-like)
    if (temp < 7500) return '#e6f3ff' // White dwarf
    return '#b3d9ff' // Blue dwarf
  }

  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.rotation.y += 0.005
    }
  })

  useEffect(() => {
    if (meshRef.current) {
      // Ensure material is properly initialized
      const material = meshRef.current.material
      if (material) {
        material.needsUpdate = true
      }
    }
  }, [temperature])

  return (
    <Sphere ref={meshRef} args={[radius, 32, 32]} position={[0, 0, 0]}>
      <meshBasicMaterial 
        color={getStarColor(temperature)}
        emissive={getStarColor(temperature)}
        emissiveIntensity={0.8}
        transparent={false}
      />
    </Sphere>
  )
}

// Planet component
const Planet = ({ 
  radius = 0.3, 
  distance = 3, 
  period = 3.52, 
  temperature = 285, 
  isAnimating = true,
  animationSpeed = 1 
}) => {
  const meshRef = useRef()
  const orbitRef = useRef()
  
  // Get planet color based on temperature
  const getPlanetColor = (temp) => {
    if (temp < 200) return '#b3e5fc' // Ice blue
    if (temp < 300) return '#4caf50' // Earth green  
    if (temp < 500) return '#ff9800' // Warm orange
    return '#f44336' // Hot red
  }

  useFrame((state) => {
    if (meshRef.current && isAnimating) {
      const elapsed = state.clock.getElapsedTime() * animationSpeed
      const angle = (elapsed / period) * 2 * Math.PI
      
      meshRef.current.position.x = Math.cos(angle) * distance
      meshRef.current.position.z = Math.sin(angle) * distance
      
      // Rotate planet
      meshRef.current.rotation.y += 0.02
    }
  })

  useEffect(() => {
    if (meshRef.current) {
      // Ensure material is properly initialized
      const material = meshRef.current.material
      if (material) {
        material.needsUpdate = true
      }
    }
  }, [temperature, radius])

  return (
    <group ref={orbitRef}>
      {/* Orbital path */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[distance - 0.02, distance + 0.02, 64]} />
        <meshBasicMaterial color="#ffffff" opacity={0.1} transparent />
      </mesh>
      
      {/* Planet */}
      <Sphere ref={meshRef} args={[radius, 32, 32]} position={[distance, 0, 0]}>
        <meshStandardMaterial 
          color={getPlanetColor(temperature)}
          metalness={0.1}
          roughness={0.3}
          emissive={getPlanetColor(temperature)}
          emissiveIntensity={0.2}
          transparent={false}
        />
      </Sphere>
    </group>
  )
}

// Reference objects (Earth, Jupiter)
const ReferenceObject = ({ type, position, show }) => {
  if (!show) return null
  
  const config = {
    earth: { radius: 0.2, color: '#4caf50', label: 'Earth' },
    jupiter: { radius: 0.7, color: '#d2691e', label: 'Jupiter' }
  }
  
  const obj = config[type]
  
  return (
    <group position={position}>
      <Sphere args={[obj.radius, 16, 16]}>
        <meshStandardMaterial 
          color={obj.color} 
          opacity={0.7} 
          transparent={true}
          metalness={0.0}
          roughness={0.5}
        />
      </Sphere>
      <Html position={[0, obj.radius + 0.3, 0]} center>
        <div className="bg-slate-800 px-2 py-1 rounded text-xs text-white border border-slate-600">
          {obj.label}
        </div>
      </Html>
    </group>
  )
}

// Info overlay component
const InfoOverlay = ({ koiData, prediction, show }) => {
  if (!show) return null
  
  return (
    <Html position={[0, 3, 0]} center>
      <div className="bg-slate-800/90 backdrop-blur-sm p-4 rounded-lg border border-slate-600 text-white min-w-60">
        <h3 className="font-bold text-lg mb-2">{koiData?.koi_id || 'Unknown KOI'}</h3>
        <div className="space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-400">Classification:</span>
            <span className={prediction?.prediction === 'CONFIRMED' ? 'text-green-400' : 'text-red-400'}>
              {prediction?.prediction || 'Unknown'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Confidence:</span>
            <span>{prediction ? `${(prediction.confidence * 100).toFixed(1)}%` : 'N/A'}</span>
          </div>
          {koiData?.koi_prad && (
            <div className="flex justify-between">
              <span className="text-slate-400">Radius:</span>
              <span>{koiData.koi_prad.toFixed(2)} R⊕</span>
            </div>
          )}
          {koiData?.koi_period && (
            <div className="flex justify-between">
              <span className="text-slate-400">Period:</span>
              <span>{koiData.koi_period.toFixed(2)} days</span>
            </div>
          )}
          {koiData?.koi_teq && (
            <div className="flex justify-between">
              <span className="text-slate-400">Temperature:</span>
              <span>{koiData.koi_teq.toFixed(0)} K</span>
            </div>
          )}
        </div>
      </div>
    </Html>
  )
}

// Main 3D Scene
const Scene3D = ({ koiData, prediction, controls }) => {
  // Calculate planet properties
  const planetRadius = koiData?.koi_prad ? Math.max(0.1, Math.min(2.0, koiData.koi_prad * 0.3)) : 0.3
  const orbitDistance = koiData?.koi_period ? Math.max(2, Math.min(8, koiData.koi_period * 0.8)) : 3
  const planetTemp = koiData?.koi_teq || 285
  const period = koiData?.koi_period || 3.52

  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={0.4} />
      <directionalLight position={[5, 5, 5]} intensity={1} />
      <pointLight position={[0, 0, 0]} intensity={2} color="#ffffff" />
      <pointLight position={[10, 10, 10]} intensity={0.8} color="#ffffff" />
      <pointLight position={[-10, -10, -10]} intensity={0.3} color="#ffffff" />
      
      {/* Star */}
      <Star radius={1} temperature={5778} />
      
      {/* Planet */}
      <Planet 
        radius={planetRadius}
        distance={orbitDistance}
        period={period}
        temperature={planetTemp}
        isAnimating={controls.isAnimating}
        animationSpeed={controls.animationSpeed}
      />
      
      {/* Reference objects */}
      <ReferenceObject 
        type="earth" 
        position={[-6, 0, 0]} 
        show={controls.showReferences} 
      />
      <ReferenceObject 
        type="jupiter" 
        position={[-6, -2, 0]} 
        show={controls.showReferences} 
      />
      
      {/* Info overlay */}
      <InfoOverlay 
        koiData={koiData}
        prediction={prediction}
        show={controls.showInfo}
      />
      
      {/* Camera controls */}
      <OrbitControls 
        enableZoom={true}
        enablePan={true}
        enableRotate={true}
        minDistance={2}
        maxDistance={15}
        autoRotate={controls.autoRotate}
        autoRotateSpeed={0.5}
      />
    </>
  )
}

// Main component
const PlanetViewer3D = ({ koiData, prediction }) => {
  const [controls, setControls] = useState({
    isAnimating: true,
    animationSpeed: 1,
    showReferences: false,
    showInfo: true,
    autoRotate: false
  })

  const toggleAnimation = () => {
    setControls(prev => ({ ...prev, isAnimating: !prev.isAnimating }))
  }

  const resetView = () => {
    setControls(prev => ({ 
      ...prev, 
      isAnimating: true, 
      animationSpeed: 1,
      autoRotate: false 
    }))
  }

  const toggleReferences = () => {
    setControls(prev => ({ ...prev, showReferences: !prev.showReferences }))
  }

  const toggleInfo = () => {
    setControls(prev => ({ ...prev, showInfo: !prev.showInfo }))
  }

  const toggleAutoRotate = () => {
    setControls(prev => ({ ...prev, autoRotate: !prev.autoRotate }))
  }

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">3D Planet Visualization</h3>
        <div className="flex items-center space-x-2">
          <button
            onClick={toggleAnimation}
            className="btn-secondary flex items-center space-x-2 text-sm"
          >
            {controls.isAnimating ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{controls.isAnimating ? 'Pause' : 'Play'}</span>
          </button>
          
          <button
            onClick={resetView}
            className="btn-secondary text-sm"
            title="Reset View"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          
          <div className="relative group">
            <button className="btn-secondary text-sm">
              <Settings className="w-4 h-4" />
            </button>
            
            {/* Dropdown menu */}
            <div className="absolute right-0 top-full mt-2 w-48 bg-slate-800 border border-slate-600 rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-10">
              <div className="p-2 space-y-2">
                <label className="flex items-center space-x-2 text-sm">
                  <input
                    type="checkbox"
                    checked={controls.showReferences}
                    onChange={toggleReferences}
                    className="rounded"
                  />
                  <span>Show References</span>
                </label>
                
                <label className="flex items-center space-x-2 text-sm">
                  <input
                    type="checkbox"
                    checked={controls.showInfo}
                    onChange={toggleInfo}
                    className="rounded"
                  />
                  <span>Show Info Card</span>
                </label>
                
                <label className="flex items-center space-x-2 text-sm">
                  <input
                    type="checkbox"
                    checked={controls.autoRotate}
                    onChange={toggleAutoRotate}
                    className="rounded"
                  />
                  <span>Auto Rotate</span>
                </label>
                
                <div className="pt-2 border-t border-slate-600">
                  <label className="block text-xs text-slate-400 mb-1">
                    Animation Speed: {controls.animationSpeed}x
                  </label>
                  <input
                    type="range"
                    min="0.1"
                    max="5"
                    step="0.1"
                    value={controls.animationSpeed}
                    onChange={(e) => setControls(prev => ({ 
                      ...prev, 
                      animationSpeed: parseFloat(e.target.value) 
                    }))}
                    className="w-full"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3D Canvas */}
      <div className="h-96 w-full rounded-lg overflow-hidden bg-gradient-to-br from-slate-900 via-blue-900 to-purple-900">
        <ThreeErrorBoundary>
          <Canvas 
            camera={{ position: [5, 3, 5], fov: 50 }}
            gl={{ 
              antialias: true, 
              alpha: false,
              powerPreference: "high-performance"
            }}
            dpr={[1, 2]}
            performance={{ min: 0.5 }}
          >
            <Suspense fallback={
              <div className="h-full w-full flex items-center justify-center">
                <div className="text-slate-300">Loading 3D scene...</div>
              </div>
            }>
              <Scene3D 
                koiData={koiData}
                prediction={prediction}
                controls={controls}
              />
            </Suspense>
          </Canvas>
        </ThreeErrorBoundary>
      </div>

      {/* Planet System Info */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
        <div className="bg-slate-700/50 p-3 rounded-lg">
          <p className="text-slate-400">Star Type</p>
          <p className="text-white font-medium">G-type (Sun-like)</p>
        </div>
        <div className="bg-slate-700/50 p-3 rounded-lg">
          <p className="text-slate-400">Planet Size</p>
          <p className="text-white font-medium">
            {koiData?.koi_prad ? `${koiData.koi_prad.toFixed(2)} R⊕` : 'Unknown'}
          </p>
        </div>
        <div className="bg-slate-700/50 p-3 rounded-lg">
          <p className="text-slate-400">Orbit Period</p>
          <p className="text-white font-medium">
            {koiData?.koi_period ? `${koiData.koi_period.toFixed(2)} days` : 'Unknown'}
          </p>
        </div>
        <div className="bg-slate-700/50 p-3 rounded-lg">
          <p className="text-slate-400">Temperature</p>
          <p className="text-white font-medium">
            {koiData?.koi_teq ? `${koiData.koi_teq.toFixed(0)} K` : 'Unknown'}
          </p>
        </div>
      </div>

      {/* Controls help */}
      <div className="bg-blue-500/10 border border-blue-500/30 p-3 rounded-lg">
        <div className="flex items-start space-x-2">
          <Info className="w-4 h-4 text-blue-400 mt-0.5 flex-shrink-0" />
          <div className="text-sm text-blue-300">
            <p className="font-medium mb-1">3D Controls:</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <span>• Drag: Rotate view</span>
              <span>• Scroll: Zoom in/out</span>
              <span>• Right-click: Pan</span>
              <span>• Space: Toggle animation</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default PlanetViewer3D