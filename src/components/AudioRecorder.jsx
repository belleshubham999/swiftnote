import { useState, useRef, useEffect, useCallback } from 'react'
import { Mic, Square, Play, Pause, Download, Trash2, Volume2, RotateCcw } from 'lucide-react'
import { audioService } from '../services/audioDB'

export default function AudioRecorder() {
  const [isRecording, setIsRecording] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [recordingTime, setRecordingTime] = useState(0)
  const [recordings, setRecordings] = useState([])
  const [playingId, setPlayingId] = useState(null)
  const [playbackTimes, setPlaybackTimes] = useState({})
  const [loading, setLoading] = useState(true)
  const [deleteLoading, setDeleteLoading] = useState({})
  
  const mediaRecorderRef = useRef(null)
  const streamRef = useRef(null)
  const audioRefsRef = useRef({})
  const chunksRef = useRef([])
  const recordingIntervalRef = useRef(null)
  const recordingStartTimeRef = useRef(null)
  const recordingPausedTimeRef = useRef(0)

  // Load recordings on mount
  useEffect(() => {
    loadRecordings()
  }, [])

  // Recording timer
  useEffect(() => {
    if (isRecording && !isPaused) {
      recordingIntervalRef.current = setInterval(() => {
        const elapsed = Date.now() - recordingStartTimeRef.current + recordingPausedTimeRef.current
        setRecordingTime(Math.floor(elapsed / 1000))
      }, 100)
    } else {
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current)
      }
    }

    return () => {
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current)
      }
    }
  }, [isRecording, isPaused])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop())
      }
      Object.values(audioRefsRef.current).forEach(audio => {
        if (audio) {
          audio.pause()
        }
      })
    }
  }, [])

  const loadRecordings = useCallback(async () => {
    try {
      setLoading(true)
      const data = await audioService.getAll()
      setRecordings(data)
      console.log('Loaded recordings:', data)
    } catch (error) {
      console.error('Failed to load recordings:', error)
    } finally {
      setLoading(false)
    }
  }, [])

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      })
      streamRef.current = stream

      const options = { mimeType: 'audio/webm' }
      const mediaRecorder = new MediaRecorder(stream, options)
      mediaRecorderRef.current = mediaRecorder
      chunksRef.current = []
      recordingStartTimeRef.current = Date.now()
      recordingPausedTimeRef.current = 0

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data)
        }
      }

      mediaRecorder.onstop = async () => {
        try {
          const audioBlob = new Blob(chunksRef.current, { type: 'audio/webm' })

          // Save to database
          const recording = await audioService.create(audioBlob)

          // Update UI immediately
          setRecordings(prev => [recording, ...prev])
          console.log('Recording saved:', recording)
        } catch (error) {
          console.error('Error saving recording:', error)
          alert('Error saving recording: ' + error.message)
        }

        // Stop stream
        stream.getTracks().forEach(track => track.stop())
        streamRef.current = null
        setRecordingTime(0)
        setIsPaused(false)
      }

      mediaRecorder.onerror = (event) => {
        console.error('MediaRecorder error:', event.error)
        alert('Recording error: ' + event.error)
      }

      mediaRecorder.start()
      setIsRecording(true)
      setIsPaused(false)
    } catch (error) {
      console.error('Microphone error:', error)
      alert('Unable to access microphone. Please check browser permissions.')
    }
  }

  function pauseRecording() {
    if (mediaRecorderRef.current && isRecording && !isPaused) {
      mediaRecorderRef.current.pause()
      setIsPaused(true)
      console.log('Recording paused')
    }
  }

  function resumeRecording() {
    if (mediaRecorderRef.current && isRecording && isPaused) {
      mediaRecorderRef.current.resume()
      setIsPaused(false)
      recordingStartTimeRef.current = Date.now()
      console.log('Recording resumed')
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
      setIsRecording(false)
    }
  }

  function resetRecording() {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop()
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop())
    }
    streamRef.current = null
    setIsRecording(false)
    setIsPaused(false)
    setRecordingTime(0)
    chunksRef.current = []
    console.log('Recording reset')
  }

  async function togglePlayback(id) {
    const audio = audioRefsRef.current[id]
    if (!audio) {
      console.error('Audio element not found for id:', id)
      return
    }

    if (playingId === id && !audio.paused) {
      // Pause current
      audio.pause()
      setPlayingId(null)
    } else {
      // Stop all other audio
      Object.entries(audioRefsRef.current).forEach(([refId, refAudio]) => {
        if (refId !== String(id) && refAudio) {
          refAudio.pause()
          refAudio.currentTime = 0
        }
      })

      // Wait for audio to be ready before playing
      if (audio.readyState >= 2) {
        // Audio is ready
        audio.currentTime = 0
        audio.play()
          .then(() => {
            setPlayingId(id)
            console.log('Playing audio:', id)
          })
          .catch(error => {
            console.error('Play error:', error)
          })
      } else {
        // Wait for canplay event
        audio.currentTime = 0
        audio.oncanplay = () => {
          audio.oncanplay = null
          audio.play()
            .then(() => {
              setPlayingId(id)
              console.log('Playing audio:', id)
            })
            .catch(error => {
              console.error('Play error after canplay:', error)
            })
        }
      }
    }
  }

  async function deleteRecording(id) {
    try {
      setDeleteLoading(prev => ({ ...prev, [id]: true }))

      const audio = audioRefsRef.current[id]
      if (audio) {
        audio.pause()
        audio.src = ''
        delete audioRefsRef.current[id]
      }

      if (playingId === id) {
        setPlayingId(null)
      }

      // Delete from database
      await audioService.delete(id)

      // Update UI immediately
      setRecordings(prev => prev.filter(r => r.id !== id))

      setPlaybackTimes(prev => {
        const newTimes = { ...prev }
        delete newTimes[id]
        return newTimes
      })

      console.log('Recording deleted:', id)
    } catch (error) {
      console.error('Delete error:', error)
      alert('Error deleting recording')
    } finally {
      setDeleteLoading(prev => ({ ...prev, [id]: false }))
    }
  }

  async function downloadRecording(id, name) {
    try {
      const blob = await audioService.getBlob(id)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${name}.webm`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)

      // Cleanup URL
      setTimeout(() => URL.revokeObjectURL(url), 100)
    } catch (error) {
      console.error('Download error:', error)
      alert('Error downloading recording: ' + error.message)
    }
  }

  function formatTime(seconds) {
    if (!seconds || isNaN(seconds) || !isFinite(seconds)) return '0:00'
    const hours = Math.floor(seconds / 3600)
    const mins = Math.floor((seconds % 3600) / 60)
    const secs = Math.floor(seconds % 60)
    
    if (hours > 0) {
      return `${hours}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-8">
        <h2 className="text-2xl md:text-3xl font-bold mb-6">Audio Recorder</h2>

        {/* Recording Controls */}
        <div className="bg-white dark:bg-gray-800 rounded-lg p-6 md:p-8 shadow-sm border border-gray-200 dark:border-gray-700">
          <div className="flex flex-col items-center gap-6">
            {/* Recording Timer */}
            {isRecording && (
              <div className="text-center">
                <div className="text-4xl md:text-5xl font-bold text-red-600 dark:text-red-400 font-mono mb-2">
                  {formatTime(recordingTime)}
                </div>
                <div className={`inline-block px-4 py-2 rounded-lg font-medium ${
                  isPaused
                    ? 'bg-yellow-100 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-300'
                    : 'bg-red-100 dark:bg-red-900/20 text-red-700 dark:text-red-300'
                }`}>
                  {isPaused ? '⏸ Paused' : '● Recording...'}
                </div>
              </div>
            )}

            {/* Control Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              {!isRecording ? (
                <button
                  onClick={startRecording}
                  className="flex items-center gap-3 px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold transition-all transform hover:scale-105 text-base shadow-lg"
                >
                  <Mic className="w-5 h-5" />
                  Start Recording
                </button>
              ) : (
                <>
                  {!isPaused ? (
                    <button
                      onClick={pauseRecording}
                      className="flex items-center gap-2 px-6 py-3 bg-yellow-600 hover:bg-yellow-700 text-white rounded-lg font-semibold transition-all transform hover:scale-105 text-base shadow-lg"
                    >
                      <Pause className="w-5 h-5" />
                      Pause
                    </button>
                  ) : (
                    <button
                      onClick={resumeRecording}
                      className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition-all transform hover:scale-105 text-base shadow-lg"
                    >
                      <Play className="w-5 h-5" />
                      Resume
                    </button>
                  )}

                  <button
                    onClick={stopRecording}
                    className="flex items-center gap-2 px-6 py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg font-semibold transition-all transform hover:scale-105 text-base shadow-lg"
                  >
                    <Square className="w-5 h-5" />
                    Stop
                  </button>

                  <button
                    onClick={resetRecording}
                    className="flex items-center gap-2 px-6 py-3 bg-gray-600 hover:bg-gray-700 text-white rounded-lg font-semibold transition-all transform hover:scale-105 text-base shadow-lg"
                    title="Discard current recording and start over"
                  >
                    <RotateCcw className="w-5 h-5" />
                    Reset
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Recordings List */}
      <div>
        <h3 className="text-xl md:text-2xl font-bold mb-6">
          Recordings {recordings.length > 0 && `(${recordings.length})`}
        </h3>

        {recordings.length === 0 ? (
          <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600">
            <Volume2 className="w-16 h-16 mx-auto text-gray-400 mb-4" />
            <p className="text-gray-600 dark:text-gray-400 text-lg">No recordings yet. Start recording to create one.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {recordings.map((recording) => (
              <RecordingItem
                key={recording.id}
                recording={recording}
                isPlaying={playingId === recording.id}
                currentTime={playbackTimes[recording.id] || 0}
                onTogglePlayback={() => togglePlayback(recording.id)}
                onDelete={() => deleteRecording(recording.id)}
                onDownload={() => downloadRecording(recording.id, recording.name)}
                audioRef={(el) => {
                  if (el) {
                    audioRefsRef.current[recording.id] = el
                  }
                }}
                onTimeUpdate={(time) => {
                  setPlaybackTimes(prev => ({
                    ...prev,
                    [recording.id]: time
                  }))
                }}
                onEnded={() => {
                  setPlayingId(null)
                }}
                formatTime={formatTime}
                recordingId={recording.id}
                isDeleting={deleteLoading[recording.id] || false}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function RecordingItem({
  recording,
  isPlaying,
  currentTime,
  onTogglePlayback,
  onDelete,
  onDownload,
  audioRef,
  onTimeUpdate,
  onEnded,
  formatTime,
  recordingId,
  isDeleting
}) {
  const [duration, setDuration] = useState(0)
  const [audioUrl, setAudioUrl] = useState(null)
  const [loadingBlob, setLoadingBlob] = useState(true)
  const audioRefInternal = useRef(null)

  // Load audio blob
  useEffect(() => {
    let isMounted = true

    async function loadBlob() {
      try {
        // Import here to avoid circular dependencies
        const { audioService } = await import('../services/audioDB')
        const blob = await audioService.getBlob(recordingId)

        if (isMounted) {
          // Create URL immediately
          const url = URL.createObjectURL(blob)
          setAudioUrl(url)
        }
      } catch (error) {
        console.error('Error loading audio blob:', error)
      } finally {
        if (isMounted) {
          setLoadingBlob(false)
        }
      }
    }

    loadBlob()

    // Cleanup URLs on unmount
    return () => {
      isMounted = false
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl)
      }
    }
  }, [recordingId])

  const handleLoadedMetadata = () => {
    if (audioRefInternal.current) {
      const dur = audioRefInternal.current.duration
      setDuration(dur)
      console.log('Loaded metadata, duration:', dur)
    }
  }

  const handleTimeUpdate = () => {
    if (audioRefInternal.current) {
      onTimeUpdate(audioRefInternal.current.currentTime)
    }
  }

  const handleSeek = (e) => {
    if (!audioRefInternal.current || duration === 0) return
    const rect = e.currentTarget.getBoundingClientRect()
    const percent = (e.clientX - rect.left) / rect.width
    const newTime = Math.max(0, Math.min(percent * duration, duration))
    audioRefInternal.current.currentTime = newTime
  }

  if (loadingBlob) {
    return (
      <div className="p-4 md:p-6 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-center h-20">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
        </div>
      </div>
    )
  }

  if (!audioUrl) {
    return (
      <div className="p-4 md:p-6 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
        <div className="text-center py-4">
          <p className="text-gray-600 dark:text-gray-400">Failed to load audio</p>
        </div>
      </div>
    )
  }

  return (
    <div className={`p-4 md:p-6 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 hover:shadow-md transition-all ${isDeleting ? 'opacity-50 pointer-events-none' : ''}`}>
      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="flex-1 min-w-0">
          <h4 className="font-semibold text-gray-900 dark:text-white truncate text-lg">
            {recording.name}
          </h4>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {new Date(recording.createdAt).toLocaleString()}
          </p>
        </div>

        <div className="flex gap-2 flex-shrink-0">
          <button
            onClick={onDownload}
            disabled={isDeleting}
            className="p-2 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400 transition-colors disabled:opacity-50"
            title="Download"
          >
            <Download className="w-5 h-5" />
          </button>
          <button
            onClick={onDelete}
            disabled={isDeleting}
            className="p-2 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/20 text-red-600 dark:text-red-400 transition-colors disabled:opacity-50"
            title="Delete"
          >
            {isDeleting ? (
              <div className="w-5 h-5 animate-spin rounded-full border-2 border-red-600 border-t-transparent"></div>
            ) : (
              <Trash2 className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {/* Player */}
      <div className="space-y-3">
        {/* Progress Bar */}
        <div
          onClick={handleSeek}
          className="w-full h-2 bg-gray-300 dark:bg-gray-700 rounded-full cursor-pointer hover:h-3 transition-all group"
        >
          <div
            className="h-full bg-primary-600 rounded-full transition-all group-hover:bg-primary-700"
            style={{
              width: duration > 0 ? `${(currentTime / duration) * 100}%` : '0%'
            }}
          />
        </div>

        {/* Time Display */}
        <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-400">
          <span className="font-medium">{formatTime(currentTime)}</span>
          <span className="font-medium">{formatTime(duration)}</span>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-between">
          <button
            onClick={onTogglePlayback}
            disabled={isDeleting}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all disabled:opacity-50 ${
              isPlaying
                ? 'bg-primary-600 hover:bg-primary-700 text-white'
                : 'bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-900 dark:text-white'
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="w-4 h-4" />
                Pause
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                Play
              </>
            )}
          </button>

          <div className="text-sm font-medium text-gray-600 dark:text-gray-400">
            {isPlaying ? 'Playing...' : 'Ready'}
          </div>
        </div>
      </div>

      {/* Hidden Audio Element */}
      {audioUrl && (
        <audio
          ref={(el) => {
            audioRefInternal.current = el
            if (audioRef) audioRef(el)
          }}
          src={audioUrl}
          onLoadedMetadata={handleLoadedMetadata}
          onTimeUpdate={handleTimeUpdate}
          onEnded={onEnded}
          onError={(e) => {
            console.error('Audio error:', e.target.error)
          }}
          crossOrigin="anonymous"
        />
      )}
    </div>
  )
}
