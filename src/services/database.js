import Dexie from 'dexie'

class SwiftNoteDB extends Dexie {
  constructor() {
    super('SwiftNoteDB')
    
    this.version(1).stores({
      notes: '++id, title, content, tags, createdAt, updatedAt, isPinned, isArchived',
      tags: '++id, name, color, count',
      settings: 'key'
    })
    
    this.notes = this.table('notes')
    this.tags = this.table('tags')
    this.settings = this.table('settings')
  }
}

export const db = new SwiftNoteDB()

// Note operations
export const noteService = {
  async create(note) {
    const newNote = {
      title: note.title || 'Untitled Note',
      content: note.content || '',
      tags: note.tags || [],
      isPinned: note.isPinned || false,
      isArchived: note.isArchived || false,
      createdAt: new Date(),
      updatedAt: new Date(),
      wordCount: (note.content || '').split(/\s+/).length
    }
    
    const id = await db.notes.add(newNote)
    
    // Update tag counts
    for (const tag of newNote.tags) {
      await tagService.incrementCount(tag)
    }
    
    return id
  },

  async get(id) {
    return await db.notes.get(id)
  },

  async getAll() {
    return await db.notes.toArray()
  },

  async update(id, updates) {
    if (updates.content) {
      updates.wordCount = updates.content.split(/\s+/).length
    }
    updates.updatedAt = new Date()
    
    // Handle tag updates
    if (updates.tags) {
      const oldNote = await db.notes.get(id)
      const oldTags = oldNote?.tags || []
      const newTags = updates.tags || []
      
      // Decrement count for removed tags
      for (const tag of oldTags) {
        if (!newTags.includes(tag)) {
          const tagRecord = await db.tags.where('name').equals(tag).first()
          if (tagRecord) {
            const newCount = Math.max(0, tagRecord.count - 1)
            if (newCount === 0) {
              await db.tags.delete(tagRecord.id)
            } else {
              await db.tags.update(tagRecord.id, { count: newCount })
            }
          }
        }
      }
      
      // Increment count for new tags
      for (const tag of newTags) {
        if (!oldTags.includes(tag)) {
          await tagService.incrementCount(tag)
        }
      }
    }
    
    return await db.notes.update(id, updates)
  },

  async delete(id) {
    const note = await db.notes.get(id)
    
    // Decrement tag counts
    if (note?.tags) {
      for (const tag of note.tags) {
        const tagRecord = await db.tags.where('name').equals(tag).first()
        if (tagRecord) {
          const newCount = Math.max(0, tagRecord.count - 1)
          if (newCount === 0) {
            await db.tags.delete(tagRecord.id)
          } else {
            await db.tags.update(tagRecord.id, { count: newCount })
          }
        }
      }
    }
    
    return await db.notes.delete(id)
  },

  async search(query) {
    const notes = await this.getAll()
    const lowercaseQuery = query.toLowerCase()
    
    return notes.filter(note => 
      note.title.toLowerCase().includes(lowercaseQuery) ||
      note.content.toLowerCase().includes(lowercaseQuery) ||
      note.tags.some(tag => tag.toLowerCase().includes(lowercaseQuery))
    )
  }
}

// Tag operations
export const tagService = {
  async create(name, color = '#3b82f6') {
    const existing = await db.tags.where('name').equals(name).first()
    
    if (existing) {
      return existing.id
    }
    
    return await db.tags.add({
      name,
      color,
      count: 0,
      createdAt: new Date()
    })
  },

  async getAll() {
    return await db.tags.toArray()
  },

  async incrementCount(name) {
    const tag = await db.tags.where('name').equals(name).first()
    
    if (tag) {
      await db.tags.update(tag.id, { count: tag.count + 1 })
    } else {
      await this.create(name)
    }
  }
}

// Settings operations
export const settingsService = {
  async get(key) {
    const setting = await db.settings.get(key)
    return setting?.value ?? null
  },

  async set(key, value) {
    return await db.settings.put({
      key,
      value,
      updatedAt: new Date()
    })
  }
}