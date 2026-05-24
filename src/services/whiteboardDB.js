/**
 * Whiteboard storage and management service
 * Works with both web (File System Access API) and desktop (Electron)
 */

import { fsDB } from './fileSystemDB'

const WHITEBOARDS_FOLDER = 'whiteboards'
const WHITEBOARDS_INDEX = 'whiteboards.json'

class WhiteboardDB {
  constructor() {
    this.initialized = false
  }

  async init() {
    if (this.initialized) return
    await fsDB.ensureDbFolder()
    this.initialized = true
  }

  /**
   * Create a new whiteboard
   */
  async createWhiteboard(title = 'Untitled Whiteboard') {
    await this.init()
    
    const whiteboard = {
      id: Date.now().toString(),
      title,
      content: '', // Base64 encoded PNG
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      width: 1200,
      height: 800
    }

    const whiteboards = await this.getAllWhiteboards()
    whiteboards.push(whiteboard)
    await this._saveWhiteboards(whiteboards)

    return whiteboard
  }

  /**
   * Get all whiteboards
   */
  async getAllWhiteboards() {
    await this.init()
    try {
      return await fsDB.readJSON(WHITEBOARDS_INDEX)
    } catch (err) {
      return []
    }
  }

  /**
   * Get single whiteboard
   */
  async getWhiteboard(id) {
    const whiteboards = await this.getAllWhiteboards()
    return whiteboards.find(w => w.id === id)
  }

  /**
   * Save whiteboard drawing (as base64 image data)
   */
  async saveWhiteboardDrawing(id, canvasData, title) {
    await this.init()
    const whiteboards = await this.getAllWhiteboards()
    const index = whiteboards.findIndex(w => w.id === id)

    if (index === -1) {
      throw new Error(`Whiteboard ${id} not found`)
    }

    whiteboards[index] = {
      ...whiteboards[index],
      content: canvasData, // Base64 PNG
      title,
      updatedAt: new Date().toISOString()
    }

    await this._saveWhiteboards(whiteboards)
  }

  /**
   * Delete whiteboard
   */
  async deleteWhiteboard(id) {
    await this.init()
    const whiteboards = await this.getAllWhiteboards()
    const filtered = whiteboards.filter(w => w.id !== id)
    await this._saveWhiteboards(filtered)
  }

  /**
   * Save all whiteboards index
   */
  async _saveWhiteboards(whiteboards) {
    await fsDB.writeJSON(WHITEBOARDS_INDEX, whiteboards)
  }

  /**
   * Export whiteboard as PNG
   */
  async exportWhiteboard(id) {
    const whiteboard = await this.getWhiteboard(id)
    if (!whiteboard || !whiteboard.content) {
      throw new Error('Whiteboard not found or empty')
    }
    return whiteboard.content
  }

  /**
   * Import whiteboard from image
   */
  async importWhiteboardFromImage(title, imageDataUrl) {
    const whiteboard = await this.createWhiteboard(title)
    await this.saveWhiteboardDrawing(whiteboard.id, imageDataUrl, title)
    return whiteboard
  }
}

export const whiteboardDB = new WhiteboardDB()

// Whiteboard operations
export const whiteboardService = {
  async create(title) {
    return await whiteboardDB.createWhiteboard(title)
  },

  async getAll() {
    return await whiteboardDB.getAllWhiteboards()
  },

  async get(id) {
    return await whiteboardDB.getWhiteboard(id)
  },

  async save(id, canvasData, title) {
    return await whiteboardDB.saveWhiteboardDrawing(id, canvasData, title)
  },

  async delete(id) {
    return await whiteboardDB.deleteWhiteboard(id)
  },

  async export(id) {
    return await whiteboardDB.exportWhiteboard(id)
  },

  async importFromImage(title, imageDataUrl) {
    return await whiteboardDB.importWhiteboardFromImage(title, imageDataUrl)
  }
}
