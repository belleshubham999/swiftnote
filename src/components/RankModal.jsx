import { X } from 'lucide-react'

const RANKS = [
  { tier: 'Iron', minPoints: 0, maxPoints: 500, color: 'from-gray-600 to-gray-400', icon: '⚒️' },
  { tier: 'Bronze', minPoints: 501, maxPoints: 1500, color: 'from-amber-700 to-amber-600', icon: '🥉' },
  { tier: 'Silver', minPoints: 1501, maxPoints: 3500, color: 'from-gray-400 to-gray-300', icon: '🥈' },
  { tier: 'Gold', minPoints: 3501, maxPoints: 7000, color: 'from-yellow-500 to-yellow-400', icon: '🥇' },
  { tier: 'Platinum', minPoints: 7001, maxPoints: 12000, color: 'from-cyan-400 to-blue-400', icon: '💎' },
  { tier: 'Diamond', minPoints: 12001, maxPoints: 20000, color: 'from-blue-500 to-purple-500', icon: '💠' },
  { tier: 'Master', minPoints: 20001, maxPoints: 30000, color: 'from-purple-600 to-pink-500', icon: '👑' },
  { tier: 'Grandmaster', minPoints: 30001, maxPoints: 50000, color: 'from-red-600 to-red-500', icon: '🔱' },
  { tier: 'Challenger', minPoints: 50001, maxPoints: Infinity, color: 'from-yellow-400 via-red-500 to-pink-500', icon: '⚡' }
]

export default function RankModal({ isOpen, onClose, notes }) {
  if (!isOpen) return null

  // Calculate points: notes * 50 + words / 5
  const totalWords = notes.reduce((sum, note) => sum + (note.wordCount || 0), 0)
  const totalNotes = notes.filter(n => !n.isDeleted).length
  const points = Math.floor(totalNotes * 50 + totalWords / 5)

  // Find current rank
  const currentRank = RANKS.find(r => points >= r.minPoints && points <= r.maxPoints)
  const nextRank = RANKS[RANKS.indexOf(currentRank) + 1]
  const prevRank = RANKS[Math.max(0, RANKS.indexOf(currentRank) - 1)]

  const progressPercent = nextRank
    ? Math.min(100, ((points - currentRank.minPoints) / (nextRank.minPoints - currentRank.minPoints)) * 100)
    : 100

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-md w-full overflow-hidden max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className={`bg-gradient-to-r ${currentRank.color} p-4 sm:p-8 relative overflow-hidden`}>
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 hover:bg-white/20 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-white" />
          </button>

          <div className="text-center relative z-10">
            <div className="text-5xl sm:text-6xl mb-3 sm:mb-4">{currentRank.icon}</div>
            <h2 className="text-3xl sm:text-4xl font-bold text-white mb-2">{currentRank.tier}</h2>
            <p className="text-white/90 text-xs sm:text-sm">Rank Points</p>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-8">
          {/* Points */}
          <div className="text-center mb-6 sm:mb-8">
            <div className="text-4xl sm:text-5xl font-bold text-primary-600 dark:text-primary-400 mb-2">
              {points.toLocaleString()}
            </div>
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">
              {currentRank.minPoints.toLocaleString()} - {currentRank.maxPoints === Infinity ? '∞' : currentRank.maxPoints.toLocaleString()}
            </p>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 mb-6 sm:mb-8">
            <div className="bg-gray-100 dark:bg-gray-700 rounded-lg p-3 sm:p-4 text-center">
              <div className="text-xl sm:text-2xl font-bold text-primary-600 dark:text-primary-400">
                {totalNotes}
              </div>
              <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mt-1">Notes</p>
            </div>
            <div className="bg-gray-100 dark:bg-gray-700 rounded-lg p-3 sm:p-4 text-center">
              <div className="text-xl sm:text-2xl font-bold text-primary-600 dark:text-primary-400">
                {totalWords.toLocaleString()}
              </div>
              <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mt-1">Words</p>
            </div>
          </div>

          {/* Progress */}
          {nextRank && (
            <div className="mb-6 sm:mb-8">
              <div className="flex justify-between items-center mb-2 sm:mb-3 gap-2">
                <span className="text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-300 truncate">Progress to {nextRank.tier}</span>
                <span className="text-xs sm:text-sm font-bold text-primary-600 dark:text-primary-400 flex-shrink-0">
                  {Math.round(progressPercent)}%
                </span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 sm:h-3 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-primary-500 to-primary-600 h-full transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                {nextRank.minPoints - points} points to {nextRank.tier}
              </p>
            </div>
          )}

          {/* Rank Info */}
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3 sm:p-4">
            <p className="text-xs text-blue-800 dark:text-blue-300">
              <span className="font-semibold">Formula:</span> (Notes × 50) + (Words ÷ 5)
            </p>
          </div>
        </div>

        {/* Close button */}
        <button
          onClick={onClose}
          className="w-full py-2 sm:py-3 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 active:bg-gray-200 dark:active:bg-gray-600 transition-colors font-medium text-sm sm:text-base text-gray-700 dark:text-gray-300"
        >
          Close
        </button>
      </div>
    </div>
  )
}
