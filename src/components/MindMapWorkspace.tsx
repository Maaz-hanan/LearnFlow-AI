import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  GitBranch,
  Layers,
  Loader2,
  Maximize2,
  Minus,
  Plus,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { expandMindMapNodeApi, generateMoreFlashcardsApi } from '../services/api';
import type { Flashcard, MindMapNode, StudySet } from '../types';

interface MindMapWorkspaceProps {
  studySet: StudySet;
  isDark: boolean;
  onExpandNode: (parentId: string, newChildren: MindMapNode[]) => void;
  onAddFlashcards: (cards: Flashcard[]) => void;
  onGoToFlashcards: (cardId?: string) => void;
}

type Orientation = 'horizontal' | 'vertical';

interface PositionedNode {
  node: MindMapNode;
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
  branchIndex: number;
  parentId: string | null;
  hasChildren: boolean;
  isCollapsed: boolean;
}

interface Edge {
  id: string;
  from: PositionedNode;
  to: PositionedNode;
  color: string;
}

const BRANCH_COLORS = ['#2563EB', '#059669', '#D97706', '#0284C7', '#0D9488', '#4F46E5'];
const DARK_BRANCH_COLORS = ['#60A5FA', '#34D399', '#FBBF24', '#38BDF8', '#2DD4BF', '#818CF8'];

function wrapNodeLabel(label: string, maxCharsPerLine: number): string[] {
  const words = label.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxCharsPerLine) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

function findNodeAndPath(
  root: MindMapNode,
  targetId: string,
  path: string[] = []
): { node: MindMapNode; path: string[] } | null {
  const nextPath = [...path, root.name];
  if (root.id === targetId) return { node: root, path: nextPath };
  for (const child of root.children) {
    const found = findNodeAndPath(child, targetId, nextPath);
    if (found) return found;
  }
  return null;
}

export function countMindMapNodes(node: MindMapNode): number {
  return 1 + node.children.reduce((acc, child) => acc + countMindMapNodes(child), 0);
}

function computeTreeLayout(
  root: MindMapNode,
  collapsedIds: Set<string>,
  orientation: Orientation,
  isDark: boolean
): { nodes: PositionedNode[]; edges: Edge[]; bounds: { width: number; height: number } } {
  const nodes: PositionedNode[] = [];
  const edges: Edge[] = [];
  const palette = isDark ? DARK_BRANCH_COLORS : BRANCH_COLORS;

  const NODE_W = orientation === 'horizontal' ? 196 : 176;
  const NODE_H = 56;
  const H_GAP = orientation === 'horizontal' ? 76 : 24;
  const V_GAP = orientation === 'horizontal' ? 18 : 74;
  const PAD = 56;

  const getVisibleChildren = (n: MindMapNode) => (collapsedIds.has(n.id) ? [] : n.children);

  const spanMap = new Map<string, number>();
  const measureSpan = (n: MindMapNode): number => {
    const children = getVisibleChildren(n);
    if (children.length === 0) {
      spanMap.set(n.id, 1);
      return 1;
    }
    const total = children.reduce((sum, c) => sum + measureSpan(c), 0);
    spanMap.set(n.id, total);
    return total;
  };
  const totalLeaves = measureSpan(root);

  const positionNode = (
    n: MindMapNode,
    depth: number,
    slotStart: number,
    branchIndex: number,
    parent: PositionedNode | null
  ) => {
    const span = spanMap.get(n.id) ?? 1;
    const slotCenter = slotStart + span / 2;

    const x =
      orientation === 'horizontal'
        ? PAD + depth * (NODE_W + H_GAP)
        : PAD + slotCenter * (NODE_W + H_GAP) - NODE_W / 2;
    const y =
      orientation === 'horizontal'
        ? PAD + slotCenter * (NODE_H + V_GAP) - NODE_H / 2
        : PAD + depth * (NODE_H + V_GAP);

    const positioned: PositionedNode = {
      node: n,
      x,
      y,
      width: NODE_W,
      height: NODE_H,
      depth,
      branchIndex,
      parentId: parent?.node.id ?? null,
      hasChildren: n.children.length > 0,
      isCollapsed: collapsedIds.has(n.id),
    };
    nodes.push(positioned);

    if (parent) {
      edges.push({
        id: `${parent.node.id}->${n.id}`,
        from: parent,
        to: positioned,
        color: palette[branchIndex % palette.length],
      });
    }

    const children = getVisibleChildren(n);
    let cursor = slotStart;
    children.forEach((child, idx) => {
      const childBranch = depth === 0 ? idx : branchIndex;
      positionNode(child, depth + 1, cursor, childBranch, positioned);
      cursor += spanMap.get(child.id) ?? 1;
    });
  };

  positionNode(root, 0, 0, 0, null);

  let maxDepth = 0;
  nodes.forEach((p) => {
    if (p.depth > maxDepth) maxDepth = p.depth;
  });

  const width =
    orientation === 'horizontal'
      ? PAD * 2 + (maxDepth + 1) * NODE_W + maxDepth * H_GAP
      : PAD * 2 + totalLeaves * (NODE_W + H_GAP);
  const height =
    orientation === 'horizontal'
      ? PAD * 2 + totalLeaves * (NODE_H + V_GAP)
      : PAD * 2 + (maxDepth + 1) * NODE_H + maxDepth * V_GAP;

  return { nodes, edges, bounds: { width: Math.max(width, 640), height: Math.max(height, 420) } };
}

export const MindMapWorkspace: React.FC<MindMapWorkspaceProps> = ({
  studySet,
  isDark,
  onExpandNode,
  onAddFlashcards,
  onGoToFlashcards,
}) => {
  const [orientation, setOrientation] = useState<Orientation>('horizontal');
  const [selectedNodeId, setSelectedNodeId] = useState<string>(studySet.mindMap.id);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [transform, setTransform] = useState({ scale: 0.9, x: 24, y: 24 });
  const [isPanning, setIsPanning] = useState(false);
  const [isExpanding, setIsExpanding] = useState(false);
  const [isCreatingCards, setIsCreatingCards] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const panOriginRef = useRef({ x: 0, y: 0 });

  const layout = useMemo(
    () => computeTreeLayout(studySet.mindMap, collapsedIds, orientation, isDark),
    [studySet.mindMap, collapsedIds, orientation, isDark]
  );

  const fitToView = useCallback(() => {
    const el = canvasRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const scaleX = (rect.width - 32) / layout.bounds.width;
    const scaleY = (rect.height - 32) / layout.bounds.height;
    const nextScale = Math.max(0.35, Math.min(1.05, Math.min(scaleX, scaleY)));
    const nextX = Math.max(16, (rect.width - layout.bounds.width * nextScale) / 2);
    const nextY = Math.max(16, (rect.height - layout.bounds.height * nextScale) / 2);
    setTransform({ scale: nextScale, x: nextX, y: nextY });
  }, [layout.bounds.width, layout.bounds.height]);

  useEffect(() => {
    fitToView();
  }, [studySet.id, orientation, fitToView]);

  useEffect(() => {
    setSelectedNodeId(studySet.mindMap.id);
    setCollapsedIds(new Set());
  }, [studySet.id, studySet.mindMap.id]);

  const selectedInfo = useMemo(
    () =>
      findNodeAndPath(studySet.mindMap, selectedNodeId) ?? {
        node: studySet.mindMap,
        path: [studySet.mindMap.name],
      },
    [studySet.mindMap, selectedNodeId]
  );

  const toggleCollapse = (nodeId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = -e.deltaY * 0.0012;
    const nextScale = Math.max(0.3, Math.min(2.2, transform.scale + delta));
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const pointerX = e.clientX - rect.left;
    const pointerY = e.clientY - rect.top;
    const nextX = pointerX - (pointerX - transform.x) * (nextScale / transform.scale);
    const nextY = pointerY - (pointerY - transform.y) * (nextScale / transform.scale);
    setTransform({ scale: nextScale, x: nextX, y: nextY });
  };

  const handlePointerDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-node-interactive="true"]')) return;
    setIsPanning(true);
    panOriginRef.current = { x: e.clientX - transform.x, y: e.clientY - transform.y };
  };

  const handlePointerMove = (e: React.MouseEvent) => {
    if (!isPanning) return;
    setTransform((prev) => ({
      ...prev,
      x: e.clientX - panOriginRef.current.x,
      y: e.clientY - panOriginRef.current.y,
    }));
  };

  const handlePointerUp = () => setIsPanning(false);

  const handleZoomStep = (delta: number) => {
    setTransform((prev) => ({
      ...prev,
      scale: Math.max(0.3, Math.min(2.2, prev.scale + delta)),
    }));
  };

  const handleExpandSelectedWithAI = async () => {
    const target = selectedInfo.node;
    setIsExpanding(true);
    setActionError(null);
    setActionMessage(null);
    try {
      const newChildren = await expandMindMapNodeApi({
        topic: studySet.topic,
        nodeName: target.name,
        nodeSummary: target.summary,
        existingChildren: target.children.map((c) => c.name),
        parentId: target.id,
      });
      onExpandNode(target.id, newChildren);
      setCollapsedIds((prev) => {
        const next = new Set(prev);
        next.delete(target.id);
        return next;
      });
      setActionMessage(`Added ${newChildren.length} deeper concepts under "${target.name}".`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not expand mind map node.');
    } finally {
      setIsExpanding(false);
    }
  };

  const handleGenerateCardsForNode = async () => {
    const target = selectedInfo.node;
    setIsCreatingCards(true);
    setActionError(null);
    setActionMessage(null);
    try {
      const cards = await generateMoreFlashcardsApi({
        topic: studySet.topic,
        summary: `${studySet.summary} Focus on ${target.name}: ${target.summary}`,
        existingFronts: studySet.flashcards.map((f) => f.front),
        focusSubTopic: target.name,
        count: 3,
      });
      onAddFlashcards(cards);
      setActionMessage(`Added ${cards.length} flashcards for "${target.name}" to your deck.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not create flashcards for node.');
    } finally {
      setIsCreatingCards(false);
    }
  };

  const handleDownloadSvg = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgRef.current);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${studySet.topic.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-mindmap.svg`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const totalNodes = useMemo(() => countMindMapNodes(studySet.mindMap), [studySet.mindMap]);

  const relatedFlashcards = useMemo(() => {
    const needle = selectedInfo.node.name.toLowerCase();
    return studySet.flashcards.filter(
      (fc) =>
        fc.subTopicTitle.toLowerCase().includes(needle) ||
        fc.front.toLowerCase().includes(needle) ||
        fc.back.toLowerCase().includes(needle)
    );
  }, [studySet.flashcards, selectedInfo.node.name]);

  const palette = isDark ? DARK_BRANCH_COLORS : BRANCH_COLORS;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header Toolbar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Interactive Concept Map ·{' '}
            <span className="font-mono tabular-nums">{totalNodes} concepts</span>
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 mt-1 truncate">
            {studySet.topic}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setOrientation('horizontal')}
              className={`px-3 py-1.5 font-medium rounded-md transition-colors whitespace-nowrap ${
                orientation === 'horizontal'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Horizontal Tree
            </button>
            <button
              type="button"
              onClick={() => setOrientation('vertical')}
              className={`px-3 py-1.5 font-medium rounded-md transition-colors whitespace-nowrap ${
                orientation === 'vertical'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Top-Down Tree
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadSvg}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export SVG</span>
          </button>
        </div>
      </div>

      {/* Two-Zone Canvas + Node Inspector */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Interactive Vector Mind Map Stage */}
        <div className="lg:col-span-8 relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden h-[580px] select-none">
          <div
            ref={canvasRef}
            onWheel={handleWheel}
            onMouseDown={handlePointerDown}
            onMouseMove={handlePointerMove}
            onMouseUp={handlePointerUp}
            onMouseLeave={handlePointerUp}
            className={`w-full h-full relative ${isPanning ? 'cursor-grabbing' : 'cursor-grab'}`}
            style={{
              backgroundImage: `radial-gradient(${isDark ? '#1E293B' : '#CBD5E1'} 1px, transparent 1px)`,
              backgroundSize: '24px 24px',
            }}
          >
            <div
              style={{
                transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
                transformOrigin: '0 0',
                width: layout.bounds.width,
                height: layout.bounds.height,
              }}
            >
              <svg
                ref={svgRef}
                xmlns="http://www.w3.org/2000/svg"
                width={layout.bounds.width}
                height={layout.bounds.height}
                viewBox={`0 0 ${layout.bounds.width} ${layout.bounds.height}`}
                className="overflow-visible"
              >
                {/* Curved Branch Connectors */}
                {layout.edges.map((edge) => {
                  const pathD =
                    orientation === 'horizontal'
                      ? (() => {
                          const x1 = edge.from.x + edge.from.width;
                          const y1 = edge.from.y + edge.from.height / 2;
                          const x2 = edge.to.x;
                          const y2 = edge.to.y + edge.to.height / 2;
                          const midX = (x1 + x2) / 2;
                          return `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
                        })()
                      : (() => {
                          const x1 = edge.from.x + edge.from.width / 2;
                          const y1 = edge.from.y + edge.from.height;
                          const x2 = edge.to.x + edge.to.width / 2;
                          const y2 = edge.to.y;
                          const midY = (y1 + y2) / 2;
                          return `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
                        })();

                  return (
                    <path
                      key={edge.id}
                      d={pathD}
                      fill="none"
                      stroke={edge.color}
                      strokeOpacity={isDark ? 0.55 : 0.45}
                      strokeWidth={edge.from.depth === 0 ? 2.25 : 1.75}
                    />
                  );
                })}

                {/* Interactive Concept Nodes */}
                {layout.nodes.map((item) => {
                  const isRoot = item.depth === 0;
                  const isSelected = item.node.id === selectedNodeId;
                  const accent = palette[item.branchIndex % palette.length];
                  const lines = wrapNodeLabel(item.node.name, isRoot ? 20 : 22);
                  const lineHeight = 14;
                  const startY =
                    item.y + item.height / 2 - ((lines.length - 1) * lineHeight) / 2 + 4;

                  const nodeFill = isRoot
                    ? '#1D4ED8'
                    : isSelected
                      ? isDark
                        ? '#172554'
                        : '#EFF6FF'
                      : isDark
                        ? '#0F172A'
                        : '#FFFFFF';

                  const nodeStroke = isRoot
                    ? isDark
                      ? '#60A5FA'
                      : '#1E40AF'
                    : isSelected
                      ? isDark
                        ? '#60A5FA'
                        : '#2563EB'
                      : accent;

                  const textFill = isRoot ? '#FFFFFF' : isDark ? '#F1F5F9' : '#0F172A';

                  return (
                    <g
                      key={item.node.id}
                      data-node-interactive="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedNodeId(item.node.id);
                        setActionMessage(null);
                        setActionError(null);
                      }}
                      className="cursor-pointer"
                    >
                      <rect
                        x={item.x}
                        y={item.y}
                        width={item.width}
                        height={item.height}
                        rx={10}
                        fill={nodeFill}
                        stroke={nodeStroke}
                        strokeWidth={isSelected ? 2.5 : isRoot ? 2 : 1.5}
                      />

                      {lines.map((line, lineIdx) => (
                        <text
                          key={lineIdx}
                          x={item.x + item.width / 2}
                          y={startY + lineIdx * lineHeight}
                          textAnchor="middle"
                          fill={textFill}
                          fontSize={isRoot ? 12.5 : 11.5}
                          fontWeight={isRoot || item.depth === 1 ? 600 : 500}
                          fontFamily="Plus Jakarta Sans, sans-serif"
                        >
                          {line}
                        </text>
                      ))}

                      {item.hasChildren && !isRoot && (
                        <g
                          onClick={(e) => toggleCollapse(item.node.id, e)}
                          transform={
                            orientation === 'horizontal'
                              ? `translate(${item.x + item.width}, ${item.y + item.height / 2})`
                              : `translate(${item.x + item.width / 2}, ${item.y + item.height})`
                          }
                        >
                          <circle
                            r={9}
                            fill={isDark ? '#0F172A' : '#FFFFFF'}
                            stroke={accent}
                            strokeWidth={1.5}
                          />
                          <text
                            y={3.5}
                            textAnchor="middle"
                            fill={accent}
                            fontSize={12}
                            fontWeight={700}
                          >
                            {item.isCollapsed ? '+' : '−'}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Floating Canvas Controls */}
          <div className="absolute bottom-4 left-4 text-xs text-slate-500 dark:text-slate-400 bg-white/90 dark:bg-slate-950/90 backdrop-blur-xs border border-slate-200 dark:border-slate-800 px-3 py-1.5 rounded-lg pointer-events-none">
            Drag to pan · Scroll to zoom · Click any node to inspect or expand
          </div>

          <div className="absolute bottom-4 right-4 flex items-center gap-1 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-1 rounded-lg shadow-xs">
            <button
              type="button"
              onClick={() => handleZoomStep(0.18)}
              aria-label="Zoom in"
              className="p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleZoomStep(-0.18)}
              aria-label="Zoom out"
              className="p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={fitToView}
              aria-label="Fit mind map to view"
              className="p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right Concept Inspector Panel */}
        <aside className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-5">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {selectedInfo.path.join(' / ')}
              </p>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1.5">
                {selectedInfo.node.name}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                {selectedInfo.node.summary}
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Connected Sub-Concepts
                </span>
                <span className="font-mono tabular-nums">{selectedInfo.node.children.length}</span>
              </div>
              {selectedInfo.node.children.length > 0 ? (
                <ul className="space-y-1.5 max-h-40 overflow-y-auto">
                  {selectedInfo.node.children.map((child) => (
                    <li key={child.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedNodeId(child.id)}
                        className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-blue-800 dark:hover:text-blue-300 border border-slate-200 dark:border-slate-800 rounded-lg transition-colors flex items-center justify-between"
                      >
                        <span className="truncate">{child.name}</span>
                        <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 shrink-0 ml-2">
                          {child.children.length > 0 ? `${child.children.length} sub` : 'leaf'}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Leaf concept. Expand this branch with AI to break it down further.
                </p>
              )}
            </div>

            {relatedFlashcards.length > 0 && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Related Flashcards ({relatedFlashcards.length})
                </p>
                <div className="space-y-1.5">
                  {relatedFlashcards.slice(0, 3).map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => onGoToFlashcards(card.id)}
                      className="w-full text-left p-2.5 text-xs text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg transition-colors line-clamp-2"
                    >
                      {card.front}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {actionMessage && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 rounded-lg text-xs text-emerald-800 dark:text-emerald-300">
                {actionMessage}
              </div>
            )}
            {actionError && (
              <div className="p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg text-xs text-red-700 dark:text-red-300">
                {actionError}
              </div>
            )}
          </div>

          {/* AI Actions for Selected Concept */}
          <div className="space-y-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleExpandSelectedWithAI}
              disabled={isExpanding}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 rounded-lg transition-colors"
            >
              {isExpanding ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <GitBranch className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{isExpanding ? 'Expanding Branch...' : 'Expand Branch with AI'}</span>
            </button>

            <button
              type="button"
              onClick={handleGenerateCardsForNode}
              disabled={isCreatingCards}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors"
            >
              {isCreatingCards ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              )}
              <span>
                {isCreatingCards ? 'Creating Flashcards...' : 'Generate 3 Flashcards for Node'}
              </span>
            </button>

            <div className="flex items-center justify-between pt-1 text-xs text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => setCollapsedIds(new Set())}
                className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Expand All</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const lvl1Ids = studySet.mindMap.children.map((c) => c.id);
                  setCollapsedIds(new Set(lvl1Ids));
                }}
                className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <Minus className="w-3.5 h-3.5" />
                <span>Collapse Branches</span>
              </button>
              <button
                type="button"
                onClick={() => onGoToFlashcards()}
                className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 font-medium"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Deck</span>
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
