// Utility functions for SwiftNote

/**
 * Format a date to a readable string
 * @param {Date} date
 * @returns {string}
 */
export const formatDate = (date) => {
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

/**
 * Truncate text to a specific length
 * @param {string} text
 * @param {number} maxLength
 * @returns {string}
 */
export const truncate = (text, maxLength = 100) => {
  if (!text) return ''
  return text.length > maxLength ? text.substring(0, maxLength) + '...' : text
}

/**
 * Generate a unique ID
 * @returns {string}
 */
export const generateId = () => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2)
}

/**
 * Debounce a function
 * @param {Function} func
 * @param {number} delay
 * @returns {Function}
 */
export const debounce = (func, delay = 500) => {
  let timeoutId
  return function (...args) {
    clearTimeout(timeoutId)
    timeoutId = setTimeout(() => func(...args), delay)
  }
}

/**
 * Search notes by title or content
 * @param {Array} notes
 * @param {string} query
 * @returns {Array}
 */
export const searchNotes = (notes, query) => {
  if (!query.trim()) return notes
  const lowerQuery = query.toLowerCase()
  return notes.filter(note =>
    note.title.toLowerCase().includes(lowerQuery) ||
    note.content.toLowerCase().includes(lowerQuery)
  )
}

/**
 * Filter notes by tag
 * @param {Array} notes
 * @param {string} tag
 * @returns {Array}
 */
export const filterNotesByTag = (notes, tag) => {
  return notes.filter(note => note.tags.includes(tag))
}
