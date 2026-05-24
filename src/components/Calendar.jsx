import { useState, useMemo, useEffect, useRef } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export default function Calendar({ notes }) {
  const [currentDate, setCurrentDate] = useState(new Date())
  const [showYearPicker, setShowYearPicker] = useState(false)
  const yearPickerRef = useRef(null)

  // Count notes by date
  const notesByDate = useMemo(() => {
    const counts = {}
    notes.forEach(note => {
      const date = new Date(note.updatedAt).toDateString()
      counts[date] = (counts[date] || 0) + 1
    })
    return counts
  }, [notes])

  const getDaysInMonth = (date) => {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  }

  const getFirstDayOfMonth = (date) => {
    return new Date(date.getFullYear(), date.getMonth(), 1).getDay()
  }

  const prevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1))
  }

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1))
  }

  const prevYear = () => {
    setCurrentDate(new Date(currentDate.getFullYear() - 1, currentDate.getMonth()))
  }

  const nextYear = () => {
    setCurrentDate(new Date(currentDate.getFullYear() + 1, currentDate.getMonth()))
  }

  const goToToday = () => {
    setCurrentDate(new Date())
    setShowYearPicker(false)
  }

  const selectYear = (year) => {
    setCurrentDate(new Date(year, currentDate.getMonth()))
    setShowYearPicker(false)
  }

  // Scroll to current year when picker opens
  useEffect(() => {
    if (showYearPicker && yearPickerRef.current) {
      setTimeout(() => {
        const currentYearButton = yearPickerRef.current?.querySelector('[data-year="current"]')
        if (currentYearButton) {
          currentYearButton.scrollIntoView({ block: 'center', behavior: 'smooth' })
        }
      }, 0)
    }
  }, [showYearPicker])

  const daysInMonth = getDaysInMonth(currentDate)
  const firstDay = getFirstDayOfMonth(currentDate)
  const days = []

  // Add empty cells for days before month starts
  for (let i = 0; i < firstDay; i++) {
    days.push(null)
  }

  // Add days of the month
  for (let i = 1; i <= daysInMonth; i++) {
    days.push(i)
  }

  const monthName = currentDate.toLocaleString('default', { month: 'long' })
  const year = currentDate.getFullYear()
  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

  // Generate year options (current year ±150 years)
  const yearOptions = Array.from({ length: 301 }, (_, i) => year - 150 + i)

  return (
    <div className="w-full max-w-2xl mx-auto p-3 sm:p-6">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-4 sm:p-8">
        {/* Header with Month and Year */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6 sm:mb-8">
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              onClick={prevYear}
              className="p-1.5 sm:p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors active:bg-gray-100 dark:active:bg-gray-700"
              aria-label="Previous year"
            >
              <ChevronLeft className="w-4 sm:w-5 h-4 sm:h-5" />
            </button>
            <div className="relative">
              <button
                onClick={() => setShowYearPicker(!showYearPicker)}
                className="text-lg sm:text-xl font-bold px-3 py-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded transition-colors active:bg-gray-100 dark:active:bg-gray-700 min-w-16 sm:min-w-20 text-center"
              >
                {year}
              </button>
              {showYearPicker && (
                <div className="absolute top-full left-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg z-10">
                  <div className="max-h-48 overflow-y-auto" ref={yearPickerRef}>
                    <div className="grid grid-cols-1 gap-1 p-2">
                      {yearOptions.map(y => (
                        <button
                          key={y}
                          data-year={y === year ? 'current' : undefined}
                          onClick={() => selectYear(y)}
                          className={`px-4 py-2 rounded text-sm font-medium transition-colors ${
                            y === year
                              ? 'bg-primary-600 text-white'
                              : 'hover:bg-gray-100 dark:hover:bg-gray-700'
                          }`}
                        >
                          {y}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
            <button
              onClick={nextYear}
              className="p-1.5 sm:p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors active:bg-gray-100 dark:active:bg-gray-700"
              aria-label="Next year"
            >
              <ChevronRight className="w-4 sm:w-5 h-4 sm:h-5" />
            </button>
          </div>

          <div className="text-2xl sm:text-3xl font-bold">{monthName}</div>

          <div className="flex items-center gap-1 sm:gap-2 ml-auto sm:ml-0">
            <button
              onClick={prevMonth}
              className="p-1.5 sm:p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors active:bg-gray-100 dark:active:bg-gray-700"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 sm:w-5 h-4 sm:h-5" />
            </button>
            <button
              onClick={nextMonth}
              className="p-1.5 sm:p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors active:bg-gray-100 dark:active:bg-gray-700"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 sm:w-5 h-4 sm:h-5" />
            </button>
          </div>
        </div>

        {/* Weekday headers */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-4 sm:mb-6">
          {weekDays.map(day => (
            <div key={day} className="text-center font-semibold text-gray-600 dark:text-gray-400 py-2 text-xs sm:text-sm uppercase tracking-wide">
              {day.slice(0, 2)}
            </div>
          ))}
        </div>

        {/* Calendar grid */}
        <div className="grid grid-cols-7 gap-1 sm:gap-3">
          {days.map((day, idx) => {
            if (day === null) {
              return <div key={`empty-${idx}`} />
            }

            const dateObj = new Date(currentDate.getFullYear(), currentDate.getMonth(), day)
            const dateStr = dateObj.toDateString()
            const noteCount = notesByDate[dateStr] || 0
            const isToday = dateObj.toDateString() === new Date().toDateString()

            return (
              <div
                key={day}
                className={`p-1 sm:p-4 rounded-lg text-center aspect-square flex items-center justify-center transition-all active:opacity-75 ${
                  isToday
                    ? 'bg-primary-600 text-white font-semibold ring-2 ring-primary-400'
                    : 'bg-gray-50 dark:bg-gray-700/50 text-gray-700 dark:text-gray-300'
                }`}
              >
                <div className="text-sm sm:text-lg font-semibold">{day}</div>
              </div>
            )
          })}
        </div>

        {/* Today button */}
        <button
          onClick={goToToday}
          className="w-full mt-6 sm:mt-8 px-4 py-2 sm:py-3 bg-primary-600 hover:bg-primary-700 active:bg-primary-700 text-white rounded-lg transition-colors font-medium text-sm sm:text-base"
        >
          Today
        </button>
      </div>
    </div>
  )
}
