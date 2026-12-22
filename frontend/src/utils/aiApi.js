import { apiRequest } from './apiClient.js'

export function sendAiChatPrompt(prompt) {
  return apiRequest('/ai/chat', {
    method: 'POST',
    body: { prompt },
  })
}
