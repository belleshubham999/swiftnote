/**
 * Migration utilities for Dexie -> File System API transition
 */

import { noteService, tagService, settingsService, fsDB } from './fileSystemDB'

/**
 * Export all data from old Dexie database to JSON file
 */
export async function exportFromDexie() {
  try {
    // Try to open old database
    const dexieDb = await openDexieDB()
    if (!dexieDb) {
      console.warn('Old Dexie database not found')
      return null
    }

    const [notes, tags, settings] = await Promise.all([
      dexieDb.notes.toArray(),
      dexieDb.tags.toArray(),
      dexieDb.settings.toArray()
    ])

    const settingsMap = {}
    settings.forEach(s => {
      settingsMap[s.key] = s.value
    })

    return {
      version: 1,
      notes,
      tags,
      settings: settingsMap
    }
  } catch (err) {
    console.error('Failed to export from Dexie:', err)
    return null
  }
}

/**
 * Open old Dexie database
 */
function openDexieDB() {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open('SwiftNoteDB', 1)
      request.onsuccess = () => {
        const db = request.result
        const notes = db.transaction('notes', 'readonly').objectStore('notes')
        const tags = db.transaction('tags', 'readonly').objectStore('tags')
        const settings = db.transaction('settings', 'readonly').objectStore('settings')

        Promise.all([
          objectStoreToArray(notes),
          objectStoreToArray(tags),
          objectStoreToArray(settings)
        ])
          .then(([notesArr, tagsArr, settingsArr]) => {
            resolve({
              notes: notesArr,
              tags: tagsArr,
              settings: settingsArr
            })
          })
          .catch(() => resolve(null))
      }
      request.onerror = () => resolve(null)
    } catch (err) {
      resolve(null)
    }
  })
}

/**
 * Convert IDB ObjectStore to array
 */
function objectStoreToArray(objectStore) {
  return new Promise((resolve, reject) => {
    const request = objectStore.getAll()
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

/**
 * Migrate data from Dexie to File System API
 */
export async function migrateFromDexie() {
  console.log('Starting migration from Dexie to File System API...')

  const dexieData = await exportFromDexie()
  if (!dexieData) {
    console.log('No Dexie data found, starting fresh')
    return
  }

  try {
    // Import notes
    const migratedNotes = dexieData.notes.map(note => ({
      ...note,
      id: note.id?.toString() || Date.now().toString(),
      createdAt: note.createdAt?.toISOString?.() || new Date(note.createdAt).toISOString(),
      updatedAt: note.updatedAt?.toISOString?.() || new Date(note.updatedAt).toISOString()
    }))

    await fsDB.saveNotes(migratedNotes)
    console.log(`Migrated ${migratedNotes.length} notes`)

    // Import tags
    const migratedTags = dexieData.tags.map(tag => ({
      ...tag,
      id: tag.id?.toString() || Date.now().toString(),
      createdAt: tag.createdAt?.toISOString?.() || new Date().toISOString()
    }))

    await fsDB.saveTags(migratedTags)
    console.log(`Migrated ${migratedTags.length} tags`)

    // Import settings
    const settingsArray = Object.entries(dexieData.settings || {}).map(([key, value]) => ({
      key,
      value,
      updatedAt: new Date().toISOString()
    }))

    await fsDB.saveSettings(settingsArray)
    console.log(`Migrated ${settingsArray.length} settings`)

    // Clear old Dexie database
    await clearDexieDB()

    console.log('Migration completed successfully!')
    return { success: true, notes: migratedNotes.length, tags: migratedTags.length }
  } catch (err) {
    console.error('Migration failed:', err)
    throw err
  }
}

/**
 * Clear old Dexie database
 */
async function clearDexieDB() {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.deleteDatabase('SwiftNoteDB')
      request.onsuccess = () => {
        console.log('Old Dexie database cleared')
        resolve()
      }
      request.onerror = () => {
        console.warn('Could not clear Dexie database')
        resolve()
      }
    } catch (err) {
      resolve()
    }
  })
}

/**
 * Export current data to JSON file
 */
export async function exportDataToFile() {
  const data = await fsDB.exportAllData()
  const json = JSON.stringify(data, null, 2)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `swiftnote-backup-${new Date().toISOString().split('T')[0]}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/**
 * Import data from JSON file
 */
export async function importDataFromFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = async (e) => {
      try {
        const data = JSON.parse(e.target.result)
        await fsDB.importData(data)
        resolve({ success: true })
      } catch (err) {
        reject(new Error('Invalid backup file format'))
      }
    }
    reader.onerror = () => reject(new Error('Failed to read file'))
    reader.readAsText(file)
  })
}
