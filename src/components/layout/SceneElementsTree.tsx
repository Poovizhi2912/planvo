import { useMemo, useState } from 'react'
import type { ElementTreeNode } from '../../model/elementTree'
import { buildLevelElementTree, countTreeNodes } from '../../model/elementTree'
import type { ElementKind, SceneElementRef } from '../../model/types'
import { isSelected, useSceneStore } from '../../store/sceneStore'
import { InlineEditableText } from '../ui/InlineEditableText'

function kindIcon(kind: ElementKind) {
  const props = { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none' as const, 'aria-hidden': true }
  switch (kind) {
    case 'shape':
      return (
        <svg {...props}>
          <path
            d="M6 8.5V18h12V8.5L12 5 6 8.5Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      )
    case 'wall':
      return (
        <svg {...props}>
          <rect x="6" y="8" width="12" height="8" rx="1.5" stroke="currentColor" strokeWidth="2" />
        </svg>
      )
    case 'opening':
      return (
        <svg {...props}>
          <path
            d="M9 6v12h9V10.2L14.8 6H9Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      )
    case 'structuralMember':
      return (
        <svg {...props}>
          <path d="M12 5v14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      )
    case 'stair':
      return (
        <svg {...props}>
          <path
            d="M5 17h4v-4h4V9h6"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )
    case 'asset':
      return (
        <svg {...props}>
          <path
            d="M6 14h5v4H6v-4Zm7-6h5v10h-5V8Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      )
    case 'roof':
      return (
        <svg {...props}>
          <path d="M4 14 12 6l8 8" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      )
    default:
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2" />
        </svg>
      )
  }
}

function TreeRow({
  node,
  depth,
  selection,
  onSelect,
  onRename,
}: {
  node: ElementTreeNode
  depth: number
  selection: SceneElementRef[]
  onSelect: (ref: SceneElementRef) => void
  onRename: (ref: SceneElementRef, name: string) => void
}) {
  const [open, setOpen] = useState(true)
  const hasChildren = node.children.length > 0
  const selected = isSelected(selection, node.ref.id, node.ref.kind)
  const canRename = node.ref.kind !== 'roof'

  return (
    <li className="element-tree-branch">
      <div
        className={`element-tree-row ${selected ? 'is-selected' : ''}`}
        style={{ paddingLeft: `calc(0.35rem + ${depth} * 0.85rem)` }}
      >
        {hasChildren ? (
          <button
            type="button"
            className={`element-tree-chevron ${open ? 'is-open' : ''}`}
            aria-expanded={open}
            aria-label={open ? 'Collapse' : 'Expand'}
            onClick={(e) => {
              e.stopPropagation()
              setOpen((v) => !v)
            }}
          />
        ) : (
          <span className="element-tree-chevron-spacer" aria-hidden />
        )}
        <button
          type="button"
          className="element-tree-select"
          onClick={() => onSelect(node.ref)}
        >
          <span className={`element-tree-icon kind-${node.ref.kind}`}>{kindIcon(node.ref.kind)}</span>
          {canRename ? (
            <InlineEditableText
              className="element-tree-label"
              inputClassName="element-tree-label element-tree-label-input"
              value={node.label}
              onCommit={(name) => onRename(node.ref, name)}
              title="Double-click to rename"
            />
          ) : (
            <span className="element-tree-label">{node.label}</span>
          )}
        </button>
      </div>
      {hasChildren && open && (
        <ul className="element-tree-children">
          {node.children.map((child) => (
            <TreeRow
              key={child.id}
              node={child}
              depth={depth + 1}
              selection={selection}
              onSelect={onSelect}
              onRename={onRename}
            />
          ))}
        </ul>
      )}
    </li>
  )
}

export function SceneElementsTree({ levelId }: { levelId: string }) {
  const document = useSceneStore((s) => s.document)
  const selection = useSceneStore((s) => s.selection)
  const select = useSceneStore((s) => s.select)
  const updateWall = useSceneStore((s) => s.updateWall)
  const updateShape = useSceneStore((s) => s.updateShape)
  const updateOpening = useSceneStore((s) => s.updateOpening)
  const updateStructuralMember = useSceneStore((s) => s.updateStructuralMember)
  const updateStair = useSceneStore((s) => s.updateStair)
  const updateAsset = useSceneStore((s) => s.updateAsset)

  const tree = useMemo(() => buildLevelElementTree(document, levelId), [document, levelId])
  const total = useMemo(() => countTreeNodes(tree), [tree])

  const onRename = (ref: SceneElementRef, name: string) => {
    switch (ref.kind) {
      case 'wall':
        updateWall(ref.id, { name })
        break
      case 'shape':
        updateShape(ref.id, { name })
        break
      case 'opening':
        updateOpening(ref.id, { name })
        break
      case 'structuralMember':
        updateStructuralMember(ref.id, { name })
        break
      case 'stair':
        updateStair(ref.id, { name })
        break
      case 'asset':
        updateAsset(ref.id, { label: name })
        break
      default:
        break
    }
  }

  if (total === 0) {
    return (
      <p className="element-tree-empty">
        No elements on this level yet. Use the tools to draw walls, rooms, and openings.
      </p>
    )
  }

  return (
    <ul className="element-tree">
      {tree.map((node) => (
        <TreeRow
          key={node.id}
          node={node}
          depth={0}
          selection={selection}
          onSelect={(ref) => select([ref], true)}
          onRename={onRename}
        />
      ))}
    </ul>
  )
}

export function useLevelElementCount(levelId: string): number {
  const document = useSceneStore((s) => s.document)
  return useMemo(() => countTreeNodes(buildLevelElementTree(document, levelId)), [document, levelId])
}