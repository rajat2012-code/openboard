import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Crown, GraduationCap, Shield, Sliders, Sparkles, Swords } from 'lucide-react';
import { BOTS, createCustomBot } from '../data/bots';
import { BotAvatar } from '../components/bots/BotAvatar';
import { BotPlayMode, BotProfile, BotTier } from '../types';
import { useApp } from '../context/AppContext';

const TIER_META: { id: BotTier; label: string; desc: string }[] = [
  { id: 'coach', label: 'Coaches', desc: 'Interactive mentors with live guidance' },
  { id: 'beginner', label: 'Beginner (250–850)', desc: 'Friendly learning opponents' },
  { id: 'intermediate', label: 'Intermediate (950–1450)', desc: 'Tactical club challengers' },
  { id: 'advanced', label: 'Advanced (1550–2020)', desc: 'Sharp competitive players' },
  { id: 'master', label: 'Master & Engine (2180–3200)', desc: 'Grandmasters and full Stockfish power' },
];

const MODE_OPTIONS: { id: BotPlayMode; label: string; desc: string }[] = [
  { id: 'coach', label: 'Coach', desc: 'Eval bar, move badges, hints & live feedback' },
  { id: 'assisted', label: 'Assisted', desc: 'Eval bar & move badges enabled' },
  { id: 'friendly', label: 'Friendly', desc: 'Hints & takebacks allowed' },
  { id: 'challenge', label: 'Challenge', desc: 'No help — earn the Crown!' },
];

export const BotsPage: React.FC = () => {
  const navigate = useNavigate();
  const { progress } = useApp();
  const [selectedBot, setSelectedBot] = useState<BotProfile>(BOTS[0]);
  const [mode, setMode] = useState<BotPlayMode>('coach');
  const [color, setColor] = useState<'w' | 'b' | 'random'>('w');
  const [customRating, setCustomRating] = useState(1400);
  const [useCustom, setUseCustom] = useState(false);

  const activeBot = useCustom ? createCustomBot(customRating) : selectedBot;

  const handleStart = () => {
    const chosenColor = color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color;
    const id = useCustom ? `custom-${customRating}` : selectedBot.id;
    navigate(`/play/bot/${id}?mode=${mode}&color=${chosenColor}`);
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-black tracking-tight flex items-center gap-3">
            <Sparkles className="w-7 h-7 text-[#81b64c]" /> Bots & Coaches
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            All {BOTS.length} bots & coaches are 100% unlocked — plus a custom 250–3200 Elo slider!
          </p>
        </div>
        <button
          onClick={() => setUseCustom((v) => !v)}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 border transition-colors ${
            useCustom
              ? 'bg-[#81b64c] border-[#81b64c] text-white'
              : 'bg-[var(--bg-surface)] border-[var(--border-color)] hover:bg-[var(--bg-hover)]'
          }`}
        >
          <Sliders className="w-4 h-4" /> Custom Elo Bot
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Bot Roster */}
        <div className="lg:col-span-8 space-y-6">
          {useCustom && (
            <div className="bg-[var(--bg-surface)] border border-[#81b64c]/50 rounded-2xl p-5 shadow-lg space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-lg">Custom Engine Strength</h2>
                <span className="text-2xl font-black text-[#81b64c]">{customRating} Elo</span>
              </div>
              <input
                type="range"
                min={250}
                max={3200}
                step={50}
                value={customRating}
                onChange={(e) => setCustomRating(Number(e.target.value))}
                className="w-full accent-[#81b64c] cursor-pointer"
              />
              <div className="flex justify-between text-[11px] font-bold text-[var(--text-muted)]">
                <span>250 Beginner</span>
                <span>1200 Club</span>
                <span>2000 Expert</span>
                <span>3200 Engine</span>
              </div>
            </div>
          )}

          {TIER_META.map((tier) => {
            const list = BOTS.filter((b) => b.tier === tier.id);
            return (
              <section key={tier.id} className="space-y-3">
                <div>
                  <h2 className="font-extrabold text-base flex items-center gap-2">
                    {tier.id === 'coach' && <GraduationCap className="w-5 h-5 text-purple-400" />}
                    {tier.id === 'master' && <Crown className="w-5 h-5 text-amber-400" />}
                    {tier.label}
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">{tier.desc}</p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {list.map((bot) => {
                    const isSelected = !useCustom && selectedBot.id === bot.id;
                    const beaten = progress.botsDefeated.includes(bot.id);
                    const crowned = progress.challengeBotsDefeated.includes(bot.id);

                    return (
                      <button
                        key={bot.id}
                        onClick={() => {
                          setUseCustom(false);
                          setSelectedBot(bot);
                        }}
                        className={`relative p-3 rounded-xl border text-center transition-all flex flex-col items-center gap-2 ${
                          isSelected
                            ? 'bg-[#81b64c]/20 border-[#81b64c] scale-[1.02] shadow-lg'
                            : 'bg-[var(--bg-surface)] border-[var(--border-color)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        {(crowned || beaten) && (
                          <div
                            className="absolute top-2 right-2"
                            title={crowned ? 'Defeated in Challenge mode!' : 'Defeated'}
                          >
                            <Crown
                              className={`w-4 h-4 ${crowned ? 'text-amber-400 fill-amber-400' : 'text-[#81b64c]'}`}
                            />
                          </div>
                        )}
                        <BotAvatar bot={bot} size="lg" />
                        <div className="min-w-0 w-full">
                          <div className="font-extrabold text-sm truncate flex items-center justify-center gap-1">
                            {bot.title && (
                              <span
                                className={`px-1 py-0.5 text-[9px] font-black rounded text-white ${
                                  bot.tier === 'coach' ? 'bg-purple-600' : 'bg-[#812826]'
                                }`}
                              >
                                {bot.title}
                              </span>
                            )}
                            <span className="truncate">{bot.name}</span>
                          </div>
                          <div className="text-xs font-bold text-[var(--text-muted)]">{bot.rating}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        {/* Right: Selected Bot Panel */}
        <div className="lg:col-span-4">
          <div className="sticky top-6 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-6 shadow-xl space-y-5">
            <div className="flex flex-col items-center text-center gap-3">
              <BotAvatar bot={activeBot} size="xl" />
              <div>
                <div className="flex items-center justify-center gap-1.5">
                  {activeBot.title && (
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-black rounded text-white ${
                        activeBot.tier === 'coach' ? 'bg-purple-600' : 'bg-[#812826]'
                      }`}
                    >
                      {activeBot.title}
                    </span>
                  )}
                  <h2 className="text-2xl font-black">{activeBot.name}</h2>
                </div>
                <div className="text-sm font-bold text-[#81b64c] mt-0.5">
                  {activeBot.rating} Elo • {activeBot.style}
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-2 leading-relaxed">
                  {activeBot.tagline}
                </p>
              </div>
            </div>

            {/* Play Mode */}
            <div className="space-y-2">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" /> Play Mode
              </div>
              <div className="grid grid-cols-2 gap-2">
                {MODE_OPTIONS.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setMode(m.id)}
                    className={`p-2.5 rounded-xl border text-left transition-colors ${
                      mode === m.id
                        ? 'bg-[#81b64c]/20 border-[#81b64c]'
                        : 'bg-[var(--bg-card)] border-[var(--border-color)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <div className="font-extrabold text-xs">{m.label}</div>
                    <div className="text-[10px] text-[var(--text-muted)] leading-tight mt-0.5">{m.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Side Selector */}
            <div className="space-y-2">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                Play As
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'w', label: 'White', icon: '♔' },
                  { id: 'random', label: 'Random', icon: '◐' },
                  { id: 'b', label: 'Black', icon: '♚' },
                ].map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setColor(c.id as any)}
                    className={`py-2 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 ${
                      color === c.id
                        ? 'bg-[#81b64c]/20 border-[#81b64c]'
                        : 'bg-[var(--bg-card)] border-[var(--border-color)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <span>{c.icon}</span> {c.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={handleStart}
              className="w-full btn-cb-green py-4 text-base flex items-center justify-center gap-2"
            >
              <Swords className="w-5 h-5" /> Play {activeBot.name}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
