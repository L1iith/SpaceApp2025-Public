import React, { createContext, useContext, useState } from 'react'

const ChatContext = createContext()

export const useChat = () => {
  const context = useContext(ChatContext)
  if (!context) {
    throw new Error('useChat must be used within ChatProvider')
  }
  return context
}

export const ChatProvider = ({ children }) => {
  const [chatOpen, setChatOpen] = useState(false)
  const [chatContext, setChatContext] = useState({
    koiId: null,
    prediction: null,
    koiData: null
  })

  const openChat = (context = {}) => {
    if (context.koiId || context.prediction || context.koiData) {
      setChatContext({
        koiId: context.koiId || chatContext.koiId,
        prediction: context.prediction || chatContext.prediction,
        koiData: context.koiData || chatContext.koiData
      })
    }
    setChatOpen(true)
  }

  const closeChat = () => {
    setChatOpen(false)
  }

  const updateContext = (newContext) => {
    setChatContext(prev => ({
      ...prev,
      ...newContext
    }))
  }

  const clearContext = () => {
    setChatContext({
      koiId: null,
      prediction: null,
      koiData: null
    })
  }

  return (
    <ChatContext.Provider
      value={{
        chatOpen,
        chatContext,
        openChat,
        closeChat,
        updateContext,
        clearContext
      }}
    >
      {children}
    </ChatContext.Provider>
  )
}
