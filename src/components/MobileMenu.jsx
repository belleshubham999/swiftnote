import { Menu, X } from 'lucide-react'

export default function MobileMenu({ isOpen, onToggle }) {
  return (
    <button
      onClick={onToggle}
      className="lg:hidden p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg"
      title="Toggle menu"
    >
      {isOpen ? (
        <X className="w-5 h-5" />
      ) : (
        <Menu className="w-5 h-5" />
      )}
    </button>
  )
}
