import React, { useState, useRef, useEffect } from 'react'
import { Send, Bot, User, X, MessageCircle, Sparkles } from 'lucide-react'
import { chatWithAI } from '../utils/api'

const ChatBot = ({ koiId, prediction, koiData, isOpen, onClose }) => {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: `Hello! I'm your exoplanet research assistant. I can help you understand the analysis results${koiId ? ` for ${koiId}` : ''}. What would you like to know?`
    }
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const messagesEndRef = useRef(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const handleSendMessage = async (e) => {
    e.preventDefault()
    if (!input.trim() || loading) return

    const userMessage = input.trim()
    setInput('')

    // Add user message to chat
    const newMessages = [
      ...messages,
      { role: 'user', content: userMessage }
    ]
    setMessages(newMessages)
    setLoading(true)

    try {
      // Build context from prediction and KOI data
      const context = {}
      if (prediction) {
        context.classification = prediction.classification || prediction
        if (prediction.radius_prediction) {
          context.radius_prediction = prediction.radius_prediction
        }
        if (prediction.habitability_prediction) {
          context.habitability_prediction = prediction.habitability_prediction
        }
      }
      if (koiData) {
        context.koi_data = koiData
      }

      // Send message to API
      const response = await chatWithAI({
        message: userMessage,
        koi_id: koiId,
        context: Object.keys(context).length > 0 ? context : undefined,
        conversation_history: messages.map(msg => ({
          role: msg.role,
          content: msg.content
        }))
      })

      // Add AI response to chat
      setMessages([
        ...newMessages,
        {
          role: 'assistant',
          content: response.response,
          sources: response.sources
        }
      ])
    } catch (error) {
      console.error('Chat error:', error)
      setMessages([
        ...newMessages,
        {
          role: 'assistant',
          content: 'Sorry, I encountered an error processing your request. Please try again.'
        }
      ])
    } finally {
      setLoading(false)
    }
  }

  const suggestedQuestions = [
    "What does this classification mean?",
    "Why was this classified as a " + (prediction?.classification?.prediction || prediction?.prediction || "planet") + "?",
    "Is this planet habitable?",
    "Explain the light curve analysis"
  ]

  const handleSuggestionClick = (question) => {
    setInput(question)
  }

  if (!isOpen) return null

  return (
    <div className="fixed bottom-4 right-4 w-96 h-[600px] glass-card backdrop-blur-xl rounded-2xl shadow-2xl border border-white/20 flex flex-col z-50">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-white/20">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{backgroundColor: '#197ACF'}}>
            <Bot className="w-6 h-6" style={{color: '#F6F4F7'}} />
          </div>
          <div>
            <h3 className="font-semibold" style={{color: '#162748'}}>AI Assistant</h3>
            <div className="flex items-center space-x-1">
              <div className="w-2 h-2 rounded-full animate-pulse" style={{backgroundColor: '#FDB81E'}}></div>
              <span className="text-xs" style={{color: '#197ACF'}}>Online</span>
            </div>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-2 rounded-full transition-colors"
          style={{color: '#197ACF'}}
          onMouseEnter={(e) => e.target.parentElement.style.backgroundColor = 'rgba(25, 122, 207, 0.1)'}
          onMouseLeave={(e) => e.target.parentElement.style.backgroundColor = 'transparent'}
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message, index) => (
          <div
            key={index}
            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div className={`flex items-start space-x-2 max-w-[85%] ${message.role === 'user' ? 'flex-row-reverse space-x-reverse' : ''}`}>
              <div 
                className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                style={{backgroundColor: message.role === 'user' ? '#197ACF' : '#FDB81E'}}
              >
                {message.role === 'user' ? (
                  <User className="w-4 h-4" style={{color: '#F6F4F7'}} />
                ) : (
                  <Bot className="w-4 h-4" style={{color: '#162748'}} />
                )}
              </div>
              <div>
                <div
                  className="rounded-2xl p-3"
                  style={message.role === 'user' 
                    ? {backgroundColor: '#197ACF', color: '#F6F4F7'}
                    : {backgroundColor: 'rgba(246, 244, 247, 0.8)', color: '#162748', border: '1px solid rgba(25, 122, 207, 0.2)', backdropFilter: 'blur(8px)'}
                  }
                >
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
                </div>
                {message.sources && message.sources.length > 0 && (
                  <div className="mt-1 flex items-center space-x-2 text-xs" style={{color: '#197ACF'}}>
                    <Sparkles className="w-3 h-3" />
                    <span>Sources: {message.sources.join(', ')}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="flex items-start space-x-2">
              <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{backgroundColor: '#FDB81E'}}>
                <Bot className="w-4 h-4" style={{color: '#162748'}} />
              </div>
              <div className="rounded-2xl p-3" style={{backgroundColor: 'rgba(246, 244, 247, 0.8)', border: '1px solid rgba(25, 122, 207, 0.2)', backdropFilter: 'blur(8px)'}}>
                <div className="flex space-x-2">
                  <div className="w-2 h-2 rounded-full animate-bounce" style={{backgroundColor: '#197ACF'}}></div>
                  <div className="w-2 h-2 rounded-full animate-bounce" style={{backgroundColor: '#197ACF', animationDelay: '0.2s'}}></div>
                  <div className="w-2 h-2 rounded-full animate-bounce" style={{backgroundColor: '#197ACF', animationDelay: '0.4s'}}></div>
                </div>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Questions */}
      {messages.length === 1 && (
        <div className="px-4 pb-2">
          <p className="text-xs mb-2" style={{color: '#197ACF'}}>Suggested questions:</p>
          <div className="space-y-2">
            {suggestedQuestions.slice(0, 3).map((question, index) => (
              <button
                key={index}
                onClick={() => handleSuggestionClick(question)}
                className="w-full text-left text-xs px-3 py-2 rounded-lg transition-colors"
                style={{
                  backgroundColor: 'rgba(25, 122, 207, 0.1)',
                  color: '#162748',
                  border: '1px solid rgba(25, 122, 207, 0.2)'
                }}
                onMouseEnter={(e) => e.target.style.backgroundColor = 'rgba(25, 122, 207, 0.2)'}
                onMouseLeave={(e) => e.target.style.backgroundColor = 'rgba(25, 122, 207, 0.1)'}
              >
                {question}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <form onSubmit={handleSendMessage} className="p-4 border-t border-white/20">
        <div className="flex items-center space-x-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask me anything..."
            disabled={loading}
            className="flex-1 px-4 py-2 rounded-full focus:outline-none disabled:opacity-50"
            style={{
              backgroundColor: 'rgba(246, 244, 247, 0.8)',
              color: '#162748',
              backdropFilter: 'blur(8px)',
              border: '1px solid rgba(25, 122, 207, 0.2)',
              '::placeholder': {color: '#197ACF'}
            }}
            onFocus={(e) => e.target.style.borderColor = '#197ACF'}
            onBlur={(e) => e.target.style.borderColor = 'rgba(25, 122, 207, 0.2)'}
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="p-2 rounded-full transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
            style={{backgroundColor: '#197ACF', color: '#F6F4F7'}}
            onMouseEnter={(e) => !e.target.disabled && (e.target.style.backgroundColor = '#162748')}
            onMouseLeave={(e) => !e.target.disabled && (e.target.style.backgroundColor = '#197ACF')}
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </form>
    </div>
  )
}

export default ChatBot
