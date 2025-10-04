import React from 'react'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { ChatProvider, useChat } from './contexts/ChatContext'
import Navigation from './components/Navigation'
import HomePage from './pages/HomePage'
import AnalysisPage from './pages/AnalysisPage'
import AboutPage from './pages/AboutPage'
import ChatBot from './components/ChatBot'
import { MessageCircle } from 'lucide-react'

function AppContent() {
  const { chatOpen, chatContext, openChat, closeChat } = useChat()

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#F6F4F7' }}>
      <Navigation />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/analyze" element={<AnalysisPage />} />
        <Route path="/about" element={<AboutPage />} />
      </Routes>

      {/* Global Floating Chat Button */}
      {!chatOpen && (
        <button
          onClick={() => openChat()}
          className="fixed bottom-6 right-6 w-14 h-14 text-white rounded-full shadow-xl flex items-center justify-center transition-all z-40 hover:scale-110 hover:shadow-2xl"
          style={{ backgroundColor: '#197ACF' }}
          onMouseEnter={(e) => e.target.style.backgroundColor = '#162748'}
          onMouseLeave={(e) => e.target.style.backgroundColor = '#197ACF'}
          aria-label="Open AI Assistant"
        >
          <MessageCircle className="w-6 h-6" />
        </button>
      )}

      {/* Global ChatBot Component */}
      <ChatBot
        koiId={chatContext.koiId}
        prediction={chatContext.prediction}
        koiData={chatContext.koiData}
        isOpen={chatOpen}
        onClose={closeChat}
      />
    </div>
  )
}

function App() {
  return (
    <Router>
      <ChatProvider>
        <AppContent />
      </ChatProvider>
    </Router>
  )
}

export default App