import { useState } from 'react'

export default function TagInput({ tags, onChange }) {
  const [input, setInput] = useState('')
  const [showSuggestions, setShowSuggestions] = useState(false)

  const suggestions = ['work', 'personal', 'ideas', 'todo']
    .filter(tag => tag.includes(input.toLowerCase()) && !tags.includes(tag))

  function addTag(tag) {
    if (tag && !tags.includes(tag)) {
      onChange([...tags, tag])
      setInput('')
      setShowSuggestions(false)
    }
  }

  function removeTag(index) {
    onChange(tags.filter((_, i) => i !== index))
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && input.trim()) {
      e.preventDefault()
      addTag(input.trim())
    } else if (e.key === 'Backspace' && !input && tags.length > 0) {
      removeTag(tags.length - 1)
    }
  }

  return (
    <div className="relative">
      <div className="flex flex-wrap gap-2 mb-2">
        {tags.map((tag, i) => (
          <div 
            key={i}
            className="inline-flex items-center px-3 py-1 rounded-full bg-primary-100 dark:bg-primary-900 text-primary-800 dark:text-primary-200 text-sm"
          >
            {tag}
            <button
              onClick={() => removeTag(i)}
              className="ml-2 hover:text-primary-600"
            >
              ×
            </button>
          </div>
        ))}
      </div>
      
      <input
        type="text"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={handleKeyDown}
        onFocus={() => setShowSuggestions(true)}
        onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
        placeholder="Add tags to search better..."
        className="w-full px-2 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-transparent focus:outline-none focus:ring-2 focus:ring-primary-500"
      />
      
      {showSuggestions && suggestions.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg z-50">
          {suggestions.map((tag, i) => (
            <button
              key={i}
              onMouseDown={() => addTag(tag)}
              className="w-full text-left px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700"
            >
              {tag}
            </button>
          ))}
          {input.trim() && !suggestions.includes(input.trim()) && (
            <button
              onMouseDown={() => addTag(input.trim())}
              className="w-full text-left px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 text-primary-600 dark:text-primary-400"
            >
              Create "{input.trim()}"
            </button>
          )}
        </div>
      )}
    </div>
  )
}