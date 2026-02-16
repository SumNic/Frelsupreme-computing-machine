'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import CategoryTree from './CategoryTree'
import type { CategoryNode, Productivity } from './categorization.types'
import styles from './CategoryEditorModal.module.css'

/**
 * Simple category editor modal:
 * - shows CategoryTree (click node to edit)
 * - sidebar for edit/add/delete selected node
 */

type CategoryEditorModalProps = {
  categories?: CategoryNode[]
  onClose?: () => void
  onUpdateCategory?: (node: CategoryNode) => void
  onAddCategory?: (parentId: string | null, node: CategoryNode) => void
  onDeleteCategory?: (id: string) => void
}

export default function CategoryEditorModal({
  categories = [],
  onClose,
  onUpdateCategory,
  onAddCategory,
  onDeleteCategory,
}: CategoryEditorModalProps) {
  const t = useTranslations('categories')

  const [selected, setSelected] = useState<CategoryNode | null>(null)
  const [name, setName] = useState('')
  const [color, setColor] = useState('#cccccc')
  const [productivity, setProductivity] = useState<Productivity>('neutral')

  const handleSelect = (node: CategoryNode) => {
    setSelected(node)
    setName(node.name || '')
    setColor(node.color || '#cccccc')
    setProductivity(node.productivity || 'neutral')
  }

  const handleSave = () => {
    if (!selected) return
    onUpdateCategory?.({ id: selected.id, name, color, productivity, children: selected.children })
    setSelected(null)
  }

  const handleAddChild = () => {
    const node: CategoryNode = { id: `c_${Date.now()}`, name: name || 'New', color, productivity, children: [] }
    onAddCategory?.(selected?.id || null, node)
    setName('')
  }

  const handleDelete = () => {
    if (!selected) return
    onDeleteCategory?.(selected.id)
    setSelected(null)
  }

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <h3>{t('categoriesTitle')}</h3>
          <button className={styles.close} onClick={onClose} aria-label={t('close')}>
            ✕
          </button>
        </div>

        <div className={styles.content}>
          <div className={styles.treeCol}>
            <CategoryTree categories={categories} onSelect={handleSelect} />
          </div>

          <div className={styles.editCol}>
            <label className={styles.label}>{t('name')}</label>
            <input className={styles.input} value={name} onChange={e => setName(e.target.value)} />

            <label className={styles.label}>{t('color')}</label>
            <input type="color" className={styles.input} value={color} onChange={e => setColor(e.target.value)} />

            <label className={styles.label}>{t('productivityTitle')}</label>
            <select
              className={styles.input}
              value={productivity}
              onChange={e => setProductivity(e.target.value as Productivity)}
            >
              <option value="distracting">{t('productivity.distracting')}</option>
              <option value="neutral">{t('productivity.neutral')}</option>
              <option value="productive">{t('productivity.productive')}</option>
            </select>

            <div className={styles.actions}>
              <button className={styles.btn} onClick={handleSave} disabled={!selected}>
                {t('save')}
              </button>
              <button className={styles.btn} onClick={handleAddChild}>
                {t('addChild')}
              </button>
              <button className={styles.danger} onClick={handleDelete} disabled={!selected}>
                {t('delete')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
