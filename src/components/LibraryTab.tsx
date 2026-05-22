import React, { useState } from 'react';
import { Bookmark, MapPin, Trash2, Milestone, RotateCw, HelpCircle, Search, Compass, ShieldAlert, Award, Grid } from 'lucide-react';
import { useTimeTracker } from '../hooks/useTimeTracker';
import { US_TUNNELS } from '../data/tunnels';
import { motion, AnimatePresence } from 'motion/react';

interface LibraryTabProps {
  showToast: (msg: string) => void;
}

type LibrarySubTab = 'tunnels' | 'favorites' | 'workflows';

export default function LibraryTab({ showToast }: LibraryTabProps) {
  const { favorites, removeFavorite, workflows } = useTimeTracker();
  const [activeSubTab, setActiveSubTab] = useState<LibrarySubTab>('tunnels');
  const [searchQuery, setSearchQuery] = useState('');

  // Sifting queries
  const filteredTunnels = US_TUNNELS.filter(t => 
    t.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    t.city.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredFavorites = (favorites || []).filter(f => 
    f.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredWorkflows = (workflows || []).filter(w => 
    w.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-5">
      
      {/* Dynamic Filter Search & Tab Controller */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800/80 rounded-[2rem] p-4 shadow-sm space-y-4">
        
        {/* Search Input bar */}
        <div className="relative">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            placeholder={`Search Library assets...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-850/60 rounded-full pl-10 pr-4 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-550 transition-all text-zinc-800 dark:text-zinc-200"
          />
        </div>

        {/* Navigation Tabs Pill */}
        <div className="flex bg-zinc-100/80 dark:bg-zinc-950 rounded-2xl p-1 gap-1">
          {[
            { id: 'tunnels', label: 'US Tunnels', count: US_TUNNELS.length, color: 'text-blue-500' },
            { id: 'favorites', label: 'Custom Spots', count: favorites.length, color: 'text-rose-500' },
            { id: 'workflows', label: 'Pipelines', count: workflows.length, color: 'text-purple-500' },
          ].map((sub) => {
            const isSubActive = activeSubTab === sub.id;
            return (
              <button
                key={sub.id}
                onClick={() => {
                  setActiveSubTab(sub.id as LibrarySubTab);
                  setSearchQuery('');
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-1.5 rounded-xl text-[10px] font-bold transition-all relative select-none cursor-pointer`}
              >
                {isSubActive && (
                  <motion.div
                    layoutId="library-sub-pill"
                    className="absolute inset-0 bg-white dark:bg-zinc-850 rounded-xl shadow border border-zinc-200/30 dark:border-zinc-800"
                    transition={{ type: 'spring', stiffness: 350, damping: 25 }}
                  />
                )}
                <span className={`relative z-10 transition-colors duration-200 ${isSubActive ? 'text-zinc-850 dark:text-white' : 'text-zinc-400 dark:text-zinc-500 hover:text-zinc-650'}`}>
                  {sub.label}
                </span>
                <span className={`relative z-10 text-[9px] px-1.5 py-0.5 rounded-full font-mono font-bold transition-colors ${isSubActive ? 'bg-zinc-100 dark:bg-zinc-900 text-purple-600 dark:text-purple-400' : 'bg-zinc-200/50 dark:bg-zinc-900/60 text-zinc-550'}`}>
                  {sub.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Container Views with Transitions */}
      <AnimatePresence mode="wait">
        
        {/* 1. Monitored Tunnels View */}
        {activeSubTab === 'tunnels' && (
          <motion.div
            key="tunnels"
            initial={{ opacity: 0, scale: 0.98, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -10 }}
            transition={{ duration: 0.2 }}
            className="space-y-3"
          >
            {filteredTunnels.length === 0 ? (
              <div className="p-8 text-center bg-white dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800 rounded-[2rem] text-zinc-400 text-xs">
                No matching preloaded tunnels built into the registry.
              </div>
            ) : (
              filteredTunnels.map(t => (
                <div 
                  key={t.id} 
                  className="bg-white dark:bg-zinc-900 border border-zinc-150 dark:border-zinc-800 rounded-[2rem] p-5 shadow-sm hover:border-blue-500/30 transition-all group relative overflow-hidden"
                >
                  <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-15 transition-opacity pointer-events-none">
                    <Compass size={80} className="text-zinc-400 animate-spin-slow" />
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="p-3 bg-blue-50 dark:bg-blue-950/30 text-blue-500 dark:text-blue-400 rounded-2xl group-hover:scale-105 transition-transform">
                      <Milestone size={18} strokeWidth={2.5} />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold text-blue-500 bg-blue-50 dark:bg-blue-950 px-2 py-0.5 rounded-full uppercase tracking-wider">
                          Auto-Watched
                        </span>
                        <span className="text-[10px] text-zinc-400 font-medium">{t.city}</span>
                      </div>
                      <h4 className="font-bold text-sm text-zinc-800 dark:text-zinc-100">{t.name}</h4>
                    </div>
                  </div>

                  {/* Coordinates Info Board */}
                  <div className="grid grid-cols-2 gap-2 mt-4 pt-3.5 border-t border-zinc-100 dark:border-zinc-800/80 text-[10px] font-mono">
                    <div className="bg-zinc-50 dark:bg-zinc-950 rounded-xl p-2.5 hover:bg-zinc-100/80 transition-colors">
                      <span className="text-zinc-400 block uppercase text-[8px] font-bold mb-0.5">🏁 Manhattan Ingress (A)</span>
                      <span className="text-zinc-600 dark:text-zinc-350 font-bold">{t.pointA.lat.toFixed(5)}, {t.pointA.lng.toFixed(5)}</span>
                    </div>
                    <div className="bg-zinc-50 dark:bg-zinc-950 rounded-xl p-2.5 hover:bg-zinc-100/80 transition-colors">
                      <span className="text-zinc-400 block uppercase text-[8px] font-bold mb-0.5">🏁 Transit West End (B)</span>
                      <span className="text-zinc-600 dark:text-zinc-350 font-bold">{t.pointB.lat.toFixed(5)}, {t.pointB.lng.toFixed(5)}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </motion.div>
        )}

        {/* 2. Saved Custom Spots View */}
        {activeSubTab === 'favorites' && (
          <motion.div
            key="favorites"
            initial={{ opacity: 0, scale: 0.98, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -10 }}
            transition={{ duration: 0.2 }}
            className="space-y-3"
          >
            {filteredFavorites.length === 0 ? (
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800 rounded-[2rem] p-8 text-center text-zinc-450 dark:text-zinc-500 text-xs space-y-2">
                <p className="font-semibold text-zinc-600 dark:text-zinc-400">No custom spots logged</p>
                <p className="text-[11px] max-w-sm mx-auto text-zinc-400">
                  You can bookmark and name coordinate points directly inside active sessions maps. The spots directory will sync instantly!
                </p>
              </div>
            ) : (
              filteredFavorites.map(f => (
                <div 
                  key={f.id} 
                  className="flex items-center justify-between p-4 bg-white dark:bg-zinc-900 border border-zinc-150 dark:border-zinc-800 rounded-2xl hover:border-zinc-200 dark:hover:border-zinc-750 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-rose-50 dark:bg-rose-950/40 text-rose-500 rounded-xl">
                      <MapPin size={16} strokeWidth={2.5} />
                    </div>
                    <div>
                      <p className="font-bold text-sm text-zinc-800 dark:text-zinc-200">{f.name}</p>
                      <p className="text-[10px] font-mono tracking-tight text-zinc-400 mt-0.5">
                        {f.point.lat.toFixed(5)}, {f.point.lng.toFixed(5)}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      removeFavorite(f.id);
                      showToast("Spot removed from favorites");
                    }}
                    className="p-2.5 text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-xl transition-all border border-transparent"
                    id={`remove-favorite-${f.id}`}
                    title="Remove Spot"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))
            )}
          </motion.div>
        )}

        {/* 3. Saved Automation Pipelines View */}
        {activeSubTab === 'workflows' && (
          <motion.div
            key="workflows"
            initial={{ opacity: 0, scale: 0.98, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -10 }}
            transition={{ duration: 0.2 }}
            className="space-y-3"
          >
            {filteredWorkflows.length === 0 ? (
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800 rounded-[2rem] p-8 text-center text-zinc-450 dark:text-zinc-500 text-xs space-y-2">
                <p className="font-semibold text-zinc-650 dark:text-zinc-400">No automation pipelines saved</p>
                <p className="text-[11px] max-w-sm mx-auto text-zinc-400">
                  Head over to the "Automation" tab to design, configure, and save custom sequence pipelines for transit runs.
                </p>
              </div>
            ) : (
              filteredWorkflows.map(wf => (
                <div 
                  key={wf.id} 
                  className="bg-white dark:bg-zinc-900 border border-zinc-150 dark:border-zinc-805 rounded-[2rem] p-5 shadow-sm hover:border-purple-550/35 transition-all space-y-3.5"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <span className="text-[9px] font-bold text-purple-650 bg-purple-50 dark:bg-purple-950 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                          Pipeline Recipe
                        </span>
                        <span className="text-[10px] text-zinc-400 font-mono font-medium">
                          {new Date(wf.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <h4 className="font-bold text-sm text-zinc-850 dark:text-zinc-100">{wf.name}</h4>
                    </div>

                    <div className="flex items-center gap-1">
                      <div className={`w-1.5 h-1.5 rounded-full ${wf.isActive ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-350'}`} />
                      <span className="text-[9px] font-extrabold font-mono text-zinc-400 uppercase">
                        {wf.isActive ? 'Active Now' : 'Standby'}
                      </span>
                    </div>
                  </div>

                  {/* Flow Steps Blueprint */}
                  <div className="p-3 bg-zinc-50 dark:bg-zinc-950 border border-zinc-150 dark:border-zinc-850 rounded-2xl flex flex-wrap items-center gap-2">
                    {wf.steps.map((st, sIdx) => (
                      <div key={st.id} className="flex items-center gap-1.5 text-[9px]">
                        <span className="flex items-center gap-1 bg-white dark:bg-zinc-850 px-2 py-0.5 rounded-md border border-zinc-200/40 dark:border-zinc-800 font-semibold text-zinc-600 dark:text-zinc-300">
                          {st.type === 'tunnel' && <Milestone size={10} className="text-blue-500" />}
                          {st.type === 'loop' && <RotateCw size={10} className="text-yellow-500" />}
                          {st.type === 'a-to-b' && <MapPin size={10} className="text-emerald-500" />}
                          {st.name} {st.type === 'loop' && `(x${st.targetLoops})`}
                        </span>
                        {sIdx < wf.steps.length - 1 && (
                          <span className="text-zinc-300 dark:text-zinc-700 font-bold">→</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
