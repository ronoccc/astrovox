import React, { useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Compass, Minus, Plus, Sparkles, X } from 'lucide-react';
import { audioManager } from '../game/AudioManager';
import { formatNumber, GameStore } from '../game/GameStore';
import {
  BRANCH_META,
  CurrencyType,
  getSkillCost,
  SKILL_MAP,
  SKILL_NODES,
  SkillBranch,
  SkillNodeDef,
} from '../game/SkillTreeData';

interface Props {
  store: GameStore;
  onClose: () => void;
}

const CURRENCY_LABELS: Record<CurrencyType, { name: string; color: string }> = {
  credits: { name: 'Credits', color: '#38bdf8' },
  coreShards: { name: 'Core Shards', color: '#ff3d8b' },
  starlight: { name: 'Starlight', color: '#c084fc' },
  astralEssence: { name: 'Astral Essence', color: '#fde047' },
};

const BRANCH_CENTERS: Record<SkillBranch, { x: number; y: number }> = {
  genesis: { x: 0, y: 0 },
  excavation: { x: -300, y: -140 },
  automation: { x: 300, y: -140 },
  refinery: { x: -240, y: 210 },
  core: { x: 240, y: 200 },
  quantum: { x: 0, y: 310 },
  supernova: { x: 0, y: -350 },
};

const getDefaultZoom = () =>
  typeof window !== 'undefined' && window.innerWidth <= 900 ? 1.25 : 0.82;

export const ConstellationTree: React.FC<Props> = ({ store, onClose }) => {
  const state = store.getState();
  const stats = store.getStats();

  const [pan, setPan] = useState({ x: 0, y: 10 });
  const [zoom, setZoom] = useState(getDefaultZoom);
  const [selectedId, setSelectedId] = useState<string>('genesis');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ startDist: number; startZoom: number }>({
    startDist: 0,
    startZoom: getDefaultZoom(),
  });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const activeNode: SkillNodeDef = SKILL_MAP[hoveredId ?? selectedId] ?? SKILL_NODES[0];
  const activeLevel = state.skills[activeNode.id] ?? 0;
  const isMaxed = activeLevel >= activeNode.maxLevel;
  const isUnlocked = store.isSkillUnlocked(activeNode.id);
  const nextCost = getSkillCost(activeNode, activeLevel);
  const canAfford = store.canAffordSkill(activeNode.id);

  const visibleNodes = useMemo(() => {
    const showSupernova = store.canPrestige() || state.supernovaCount > 0 || state.astralEssence > 0;
    return SKILL_NODES.filter((n) => {
      if (n.branch === 'supernova' && !showSupernova) return false;
      // Fog of War: only reveal Genesis, owned nodes, or nodes directly connected to an owned parent!
      if (n.parents.length === 0) return true;
      if ((state.skills[n.id] ?? 0) > 0) return true;
      return n.parents.some((pid) => (state.skills[pid] ?? 0) > 0);
    });
  }, [state.skills, state.supernovaCount, state.astralEssence, state.crackedBodyIds]);

  const visibleIds = useMemo(() => new Set(visibleNodes.map((n) => n.id)), [visibleNodes]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('[data-node-btn="true"]')) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size >= 2) {
      dragRef.current.active = false;
      const pts = Array.from(pointersRef.current.values());
      pinchRef.current = {
        startDist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
        startZoom: zoom,
      };
      return;
    }

    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (pointersRef.current.size >= 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinchRef.current.startDist > 8 && dist > 8) {
        const nextZoom = pinchRef.current.startZoom * (dist / pinchRef.current.startDist);
        setZoom(Math.max(0.42, Math.min(2.4, nextZoom)));
      }
      return;
    }

    if (!dragRef.current.active) return;
    setPan({
      x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
    });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchRef.current.startDist = 0;
    }
    if (pointersRef.current.size === 0) {
      dragRef.current.active = false;
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    setZoom((z) => Math.max(0.45, Math.min(2.4, z * factor)));
  };

  const focusBranch = (branch: SkillBranch) => {
    const c = BRANCH_CENTERS[branch];
    setPan({ x: -c.x * zoom, y: -c.y * zoom });
  };

  const handleBuy = (id: string, buyMax: boolean) => {
    if (store.buySkill(id, buyMax)) {
      audioManager.playUpgrade();
    }
  };

  return (
    <div className="modal-backdrop constellation-backdrop" onClick={onClose}>
      <div className="modal-shell constellation-shell" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header constellation-header">
          <div className="modal-title constellation-title">
            <Sparkles size={17} color="#38bdf8" />
            <span className="hud-label-full">Constellation Skill Tree</span>
            <span className="hud-label-short">Skills</span>
            <span className="modal-subtitle">
              Drag to pan • Scroll to zoom • Click a star to upgrade
            </span>
          </div>
          <div className="constellation-header-right">
            <div className="modal-currency-bar">
              <span className="modal-currency-pill" style={{ color: '#38bdf8' }}>
                ● {formatNumber(state.credits)}
                <span className="currency-pill-word"> Credits</span>
              </span>
              {(state.coreShards > 0 || state.crackedBodyIds.length > 0) && (
                <span className="modal-currency-pill" style={{ color: '#ff3d8b' }}>
                  ● {formatNumber(state.coreShards)}
                  <span className="currency-pill-word"> Shards</span>
                </span>
              )}
              {(state.starlight > 0 || state.unlockedBodyIds.includes('halley-x')) && (
                <span className="modal-currency-pill" style={{ color: '#c084fc' }}>
                  ★ {formatNumber(state.starlight)}
                  <span className="currency-pill-word"> Starlight</span>
                </span>
              )}
              {(state.astralEssence > 0 || state.supernovaCount > 0 || store.canPrestige()) && (
                <span className="modal-currency-pill" style={{ color: '#fde047' }}>
                  ☀ {formatNumber(state.astralEssence)}
                  <span className="currency-pill-word"> Astral</span>
                </span>
              )}
            </div>
            <button className="icon-btn constellation-close-btn" onClick={onClose} title="Close">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="constellation-layout">
          {/* Interactive Pan & Zoom Star Map */}
          <div
            className="constellation-viewport"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={handlePointerUp}
            onWheel={handleWheel}
          >
            <div className="constellation-toolbar">
              {(Object.keys(BRANCH_META) as SkillBranch[]).map((branch) => {
                if (
                  branch === 'supernova' &&
                  !store.canPrestige() &&
                  state.supernovaCount === 0 &&
                  state.astralEssence === 0
                ) {
                  return null;
                }
                const meta = BRANCH_META[branch];
                return (
                  <button
                    key={branch}
                    className="branch-pill"
                    onClick={() => focusBranch(branch)}
                  >
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: meta.color,
                        boxShadow: `0 0 8px ${meta.color}`,
                      }}
                    />
                    {meta.label}
                  </button>
                );
              })}
            </div>

            <div className="zoom-controls">
              <button
                className="icon-btn"
                onClick={() => setZoom((z) => Math.min(2.4, z * 1.18))}
                title="Zoom In"
              >
                <Plus size={16} />
              </button>
              <button
                className="icon-btn"
                onClick={() => setZoom((z) => Math.max(0.45, z * 0.85))}
                title="Zoom Out"
              >
                <Minus size={16} />
              </button>
              <button
                className="icon-btn"
                onClick={() => {
                  setPan({ x: 0, y: 10 });
                  setZoom(getDefaultZoom());
                }}
                title="Center Constellation"
              >
                <Compass size={16} />
              </button>
            </div>

            <svg
              width="100%"
              height="100%"
              viewBox="-480 -380 960 760"
              preserveAspectRatio="xMidYMid meet"
              style={{ display: 'block' }}
            >
              <defs>
                <filter id="nodeGlow" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                <g>
                  {/* Subtle concentric orbital rings */}
                  {[140, 290, 440, 580].map((r) => (
                    <circle
                      key={r}
                      cx={0}
                      cy={0}
                      r={r}
                      fill="none"
                      stroke="rgba(148, 163, 184, 0.08)"
                      strokeDasharray="4 8"
                    />
                  ))}

                  {/* Constellation edges */}
                  {visibleNodes.map((node) =>
                    node.parents.map((pid) => {
                      if (!visibleIds.has(pid)) return null;
                      const parent = SKILL_MAP[pid];
                      if (!parent) return null;
                      const parentOwned = (state.skills[pid] ?? 0) > 0;
                      const childOwned = (state.skills[node.id] ?? 0) > 0;
                      const color = BRANCH_META[node.branch].color;
                      return (
                        <line
                          key={`${pid}-${node.id}`}
                          x1={parent.x}
                          y1={parent.y}
                          x2={node.x}
                          y2={node.y}
                          stroke={childOwned ? color : parentOwned ? color : 'rgba(148, 163, 184, 0.2)'}
                          strokeOpacity={childOwned ? 0.9 : parentOwned ? 0.45 : 0.25}
                          strokeWidth={childOwned ? 2.6 : 1.6}
                          strokeDasharray={parentOwned ? undefined : '5 5'}
                        />
                      );
                    }),
                  )}

                  {/* Constellation star nodes */}
                  {visibleNodes.map((node) => {
                    const lv = state.skills[node.id] ?? 0;
                    const maxed = lv >= node.maxLevel;
                    const unlocked = store.isSkillUnlocked(node.id);
                    const affordable = store.canAffordSkill(node.id);
                    const isSelected = selectedId === node.id;
                    const meta = BRANCH_META[node.branch];
                    const r = node.id === 'genesis' ? 30 : 24;

                    return (
                      <g
                        key={node.id}
                        transform={`translate(${node.x}, ${node.y})`}
                        data-node-btn="true"
                        style={{ cursor: 'pointer' }}
                        onMouseEnter={() => setHoveredId(node.id)}
                        onMouseLeave={() => setHoveredId(null)}
                        onClick={(e) => {
                          e.stopPropagation();
                          const isCoarse = window.matchMedia('(pointer: coarse)').matches;
                          const wasSelected = selectedId === node.id;
                          setSelectedId(node.id);
                          // On touch devices, first tap selects & inspects; second tap (or Upgrade button) purchases
                          if (affordable && (!isCoarse || wasSelected)) {
                            handleBuy(node.id, e.shiftKey);
                          }
                        }}
                      >
                        {affordable && (
                          <circle
                            r={r + 8}
                            fill="none"
                            stroke={meta.color}
                            strokeWidth={2}
                            strokeOpacity={0.65}
                            strokeDasharray="6 4"
                          />
                        )}
                        <circle
                          r={r}
                          fill={
                            maxed
                              ? meta.color
                              : lv > 0
                                ? '#131f3a'
                                : unlocked
                                  ? '#0b1326'
                                  : '#070b17'
                          }
                          stroke={
                            isSelected
                              ? '#ffffff'
                              : affordable || lv > 0
                                ? meta.color
                                : 'rgba(148, 163, 184, 0.28)'
                          }
                          strokeWidth={isSelected ? 3 : lv > 0 ? 2.2 : 1.5}
                          filter={lv > 0 || affordable ? 'url(#nodeGlow)' : undefined}
                        />
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={node.id === 'genesis' ? 20 : 16}
                          fill={maxed ? '#050814' : unlocked ? '#f8fafc' : '#475569'}
                          style={{ pointerEvents: 'none' }}
                        >
                          {node.icon}
                        </text>
                        <rect
                          x={-22}
                          y={r + 4}
                          width={44}
                          height={16}
                          rx={6}
                          fill="rgba(5, 8, 20, 0.88)"
                          stroke={lv > 0 ? meta.color : 'rgba(148,163,184,0.22)'}
                          strokeWidth={1}
                        />
                        <text
                          x={0}
                          y={r + 12}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontFamily="JetBrains Mono, monospace"
                          fontSize={10}
                          fontWeight={700}
                          fill={maxed ? '#fde047' : lv > 0 ? '#f8fafc' : '#94a3b8'}
                          style={{ pointerEvents: 'none' }}
                        >
                          {lv}/{node.maxLevel}
                        </text>
                        <text
                          x={0}
                          y={r + 30}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontFamily="Inter, system-ui, sans-serif"
                          fontSize={10.5}
                          fontWeight={600}
                          fill={isSelected ? '#ffffff' : unlocked ? '#cbd5e1' : '#64748b'}
                          style={{
                            pointerEvents: 'none',
                            paintOrder: 'stroke',
                            stroke: 'rgba(5, 8, 20, 0.92)',
                            strokeWidth: 3.5,
                          }}
                        >
                          {node.name.length > 18 ? `${node.name.slice(0, 17)}…` : node.name}
                        </text>
                      </g>
                    );
                  })}
                </g>
              </g>
            </svg>
          </div>

          {/* Right-Side / Collapsible Bottom Node Inspector */}
          <div className={`constellation-inspector ${detailsExpanded ? 'expanded' : 'compact'}`}>
            <div className="inspector-top-group">
              <div className="node-detail-header">
                <div
                  className="node-detail-icon"
                  style={{
                    background: `${BRANCH_META[activeNode.branch].color}22`,
                    borderColor: BRANCH_META[activeNode.branch].color,
                    color: BRANCH_META[activeNode.branch].color,
                  }}
                >
                  {activeNode.icon}
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="node-detail-branch" style={{ color: BRANCH_META[activeNode.branch].color }}>
                    {BRANCH_META[activeNode.branch].label} Branch
                  </div>
                  <div className="node-detail-name-row">
                    <span className="node-detail-name">{activeNode.name}</span>
                    <span className="node-detail-level">
                      Lv {activeLevel}/{activeNode.maxLevel}
                    </span>
                  </div>
                  <div className="node-detail-effect-inline">{activeNode.effectPerLevel}</div>
                </div>
                <button
                  className="inspector-toggle-btn"
                  onClick={() => setDetailsExpanded((v) => !v)}
                  title={detailsExpanded ? 'Collapse details' : 'Show details & telemetry'}
                >
                  {detailsExpanded ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
                </button>
              </div>

              <div className="inspector-details-extra">
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: '#cbd5e1' }}>
                  {activeNode.description}
                </p>

                <div className="stat-summary-box">
                  <div style={{ fontSize: 11, color: '#94a3b8', textTransform: 'uppercase' }}>
                    Effect per Level
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#f8fafc' }}>
                    {activeNode.effectPerLevel}
                  </div>
                </div>

                <div className="stat-summary-box">
                  <div style={{ fontSize: 11, color: '#94a3b8', textTransform: 'uppercase' }}>
                    Current Rig Telemetry
                  </div>
                  <div className="stat-line">
                    <span>Beam Damage</span>
                    <span>
                      {stats.beamDamage < 100
                        ? stats.beamDamage.toFixed(1)
                        : formatNumber(stats.beamDamage)}{' '}
                      / tick
                    </span>
                  </div>
                  <div className="stat-line">
                    <span>Mining Radius</span>
                    <span>{stats.miningRadius.toFixed(2)} vox</span>
                  </div>
                  <div className="stat-line">
                    <span>Active Fleet</span>
                    <span>
                      {stats.scoutCount + stats.bargeCount + stats.trenchCount + stats.seekerCount}{' '}
                      units
                    </span>
                  </div>
                  <div className="stat-line">
                    <span>Ore Multiplier</span>
                    <span>{stats.valueMultiplier.toFixed(2)}x</span>
                  </div>
                  {stats.prismaticRicochets > 0 && (
                    <div className="stat-line" style={{ color: '#2dd4bf' }}>
                      <span>Prismatic Ricochets</span>
                      <span>{stats.prismaticRicochets} / crit</span>
                    </div>
                  )}
                  {stats.temporalEchoChance > 0 && (
                    <div className="stat-line" style={{ color: '#2dd4bf' }}>
                      <span>Temporal Echo</span>
                      <span>{Math.round(stats.temporalEchoChance * 100)}%</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="inspector-buy-group">
              {!isMaxed ? (
                <div className="inspector-cost-row">
                  <span style={{ color: '#94a3b8' }}>Next Level</span>
                  <span style={{ color: CURRENCY_LABELS[activeNode.currency].color, fontWeight: 700 }}>
                    {formatNumber(nextCost)} {CURRENCY_LABELS[activeNode.currency].name}
                  </span>
                </div>
              ) : (
                <div
                  style={{
                    textAlign: 'center',
                    fontFamily: 'var(--font-mono)',
                    fontSize: 12,
                    color: '#fde047',
                    fontWeight: 700,
                  }}
                >
                  ★ CONSTELLATION NODE MAXED ★
                </div>
              )}

              {!isUnlocked && (
                <div style={{ fontSize: 11.5, color: '#f87171', textAlign: 'center' }}>
                  Requires at least 1 level in a connected parent node.
                </div>
              )}

              <div className="buy-row">
                <button
                  className="buy-btn"
                  disabled={!canAfford || isMaxed}
                  onClick={() => handleBuy(activeNode.id, false)}
                >
                  {isMaxed ? 'Maxed' : 'Upgrade (+1)'}
                </button>
                <button
                  className="buy-btn secondary"
                  disabled={!canAfford || isMaxed}
                  onClick={() => handleBuy(activeNode.id, true)}
                >
                  Max
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
