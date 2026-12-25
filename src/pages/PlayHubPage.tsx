import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Share2,
  Bot,
  Users,
  Clock,
  Swords,
  Copy,
  Check,
  Loader2,
  Trophy,
  Eye,
  GraduationCap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { createChallengeRoomApi, getRoomTokenKey, listActiveRoomsApi } from '../services/socket';
import { getBestRating } from '../services/chesscomApi';

const TIME_CONTROLS = [
  { group: 'Bullet', label: '1 min', baseMs: 60000, incMs: 0, tc: '1+0' },
  { group: 'Bullet', label: '1 | 1', baseMs: 60000, incMs: 1000, tc: '1+1' },
  { group: 'Bullet', label: '2 | 1', baseMs: 120000, incMs: 1000, tc: '2+1' },
  { group: 'Blitz', label: '3 min', baseMs: 180000, incMs: 0, tc: '3+0' },
  { group: 'Blitz', label: '3 | 2', baseMs: 180000, incMs: 2000, tc: '3+2' },
  { group: 'Blitz', label: '5 min', baseMs: 300000, incMs: 0, tc: '5+0' },
  { group: 'Blitz', label: '5 | 3', baseMs: 300000, incMs: 3000, tc: '5+3' },
  { group: 'Rapid', label: '10 min', baseMs: 600000, incMs: 0, tc: '10+0' },
  { group: 'Rapid', label: '15 | 10', baseMs: 900000, incMs: 10000, tc: '15+10' },
  { group: 'Rapid', label: '30 min', baseMs: 1800000, incMs: 0, tc: '30+0' },
  { group: 'Daily', label: 'Unlimited', baseMs: 0, incMs: 0, tc: 'Unlimited' },
];

export const PlayHubPage: React.FC = () => {
  const navigate = useNavigate();
  const { connectedAccount, playerDisplayName, notify } = useApp();
  const [selectedTc, setSelectedTc] = useState(TIME_CONTROLS[6]); // 5|3 default
  const [hostColor, setHostColor] = useState<'w' | 'b' | 'random'>('random');
  const [allowTakebacks, setAllowTakebacks] = useState(true);
  const [allowSpectators, setAllowSpectators] = useState(true);
  const [allowChat, setAllowChat] = useState(true);
  const [customMin, setCustomMin] = useState(10);
  const [customInc, setCustomInc] = useState(5);
  const [useCustom, setUseCustom] = useState(false);
  const [creating, setCreating] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [activeRooms, setActiveRooms] = useState<any[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    listActiveRoomsApi().then(setActiveRooms);
    const t = setInterval(() => listActiveRoomsApi().then(setActiveRooms), 6000);
    return () => clearInterval(t);
  }, []);

  const handleCreateChallenge = async () => {
    setCreating(true);
    try {
      const baseMs = useCustom ? customMin * 60000 : selectedTc.baseMs;
      const incrementMs = useCustom ? customInc * 1000 : selectedTc.incMs;
      const label = useCustom ? `${customMin}+${customInc}` : selectedTc.tc;

      const res = await createChallengeRoomApi({
        hostName: playerDisplayName || 'Host',
        hostRating: connectedAccount ? getBestRating(connectedAccount.stats) : 1200,
        hostAvatar: connectedAccount?.profile?.avatar,
        settings: {
          baseMs,
          incrementMs,
          timeControlLabel: label,
          hostColor,
          allowTakebacks,
          allowSpectators,
          allowChat,
        },
      });
      localStorage.setItem(getRoomTokenKey(res.roomId), res.token);
      notify(`Challenge room ${res.roomId} created!`, 'success');
      navigate(`/play/friend/${res.roomId}`);
    } catch (err: any) {
      notify(err?.message || 'Could not create room.', 'warning');
    } finally {
      setCreating(false);
    }
  };

  const handleJoinCode = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = joinCode.trim().toUpperCase();
    if (clean) navigate(`/play/friend/${clean}`);
  };

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6 animate-fade-in">
      <div>
        <h1 className="text-3xl font-black tracking-tight flex items-center gap-3">
          <Swords className="w-8 h-8 text-[#81b64c]" /> Play Chess
        </h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Create a shareable Challenge Link for friends, play unlocked Bots & Coaches, or pass & play locally.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Create Challenge Link Card */}
        <div className="lg:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-6 shadow-xl space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-xl flex items-center gap-2">
              <Share2 className="w-5 h-5 text-[#81b64c]" /> Challenge a Friend (Link + QR)
            </h2>
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#81b64c]/20 text-[#81b64c]">
              Live WebSocket
            </span>
          </div>

          {/* Time Controls */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" /> Time Control
              </span>
              <button
                onClick={() => setUseCustom((v) => !v)}
                className="text-xs font-bold text-[#81b64c] hover:underline"
              >
                {useCustom ? 'Use Presets' : 'Custom Time'}
              </button>
            </div>

            {!useCustom ? (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {TIME_CONTROLS.map((tc) => (
                  <button
                    key={tc.tc}
                    onClick={() => setSelectedTc(tc)}
                    className={`py-2.5 px-2 rounded-xl border text-center transition-all ${
                      selectedTc.tc === tc.tc
                        ? 'bg-[#81b64c]/20 border-[#81b64c] text-[var(--text-primary)]'
                        : 'bg-[var(--bg-card)] border-[var(--border-color)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <div className="font-extrabold text-sm">{tc.label}</div>
                    <div className="text-[10px] text-[var(--text-muted)] font-semibold">{tc.group}</div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)]">
                <label className="text-xs font-bold text-[var(--text-muted)]">
                  Minutes per side
                  <input
                    type="number"
                    min={0}
                    max={180}
                    value={customMin}
                    onChange={(e) => setCustomMin(Math.max(0, Number(e.target.value)))}
                    className="mt-1 w-full px-3 py-2 rounded-lg bg-[var(--bg-panel)] border border-[var(--border-color)] text-[var(--text-primary)]"
                  />
                </label>
                <label className="text-xs font-bold text-[var(--text-muted)]">
                  Increment (seconds)
                  <input
                    type="number"
                    min={0}
                    max={180}
                    value={customInc}
                    onChange={(e) => setCustomInc(Math.max(0, Number(e.target.value)))}
                    className="mt-1 w-full px-3 py-2 rounded-lg bg-[var(--bg-panel)] border border-[var(--border-color)] text-[var(--text-primary)]"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Color Choice */}
          <div className="space-y-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              Your Color
            </span>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'w', label: 'White', icon: '♔' },
                { id: 'random', label: 'Random', icon: '◐' },
                { id: 'b', label: 'Black', icon: '♚' },
              ].map((c) => (
                <button
                  key={c.id}
                  onClick={() => setHostColor(c.id as any)}
                  className={`py-2.5 rounded-xl border font-bold text-sm flex items-center justify-center gap-2 transition-colors ${
                    hostColor === c.id
                      ? 'bg-[#81b64c]/20 border-[#81b64c]'
                      : 'bg-[var(--bg-card)] border-[var(--border-color)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <span className="text-lg">{c.icon}</span> {c.label}
                </button>
              ))}
            </div>
          </div>

          {/* Room Toggles */}
          <div className="flex flex-wrap gap-4 text-xs font-bold text-[var(--text-secondary)]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={allowTakebacks}
                onChange={(e) => setAllowTakebacks(e.target.checked)}
                className="accent-[#81b64c] w-4 h-4"
              />
              Allow Takebacks
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={allowSpectators}
                onChange={(e) => setAllowSpectators(e.target.checked)}
                className="accent-[#81b64c] w-4 h-4"
              />
              Allow Spectators
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={allowChat}
                onChange={(e) => setAllowChat(e.target.checked)}
                className="accent-[#81b64c] w-4 h-4"
              />
              Live Chat
            </label>
          </div>

          <button
            onClick={handleCreateChallenge}
            disabled={creating}
            className="w-full btn-cb-green py-4 text-base flex items-center justify-center gap-2"
          >
            {creating ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" /> Creating Challenge Room…
              </>
            ) : (
              <>
                <Share2 className="w-5 h-5" /> Create Shareable Challenge Link
              </>
            )}
          </button>
        </div>

        {/* Right Side: Join + Other Modes */}
        <div className="lg:col-span-5 space-y-4">
          <form
            onSubmit={handleJoinCode}
            className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-5 shadow space-y-3"
          >
            <h3 className="font-extrabold text-base">Join by Room Code</h3>
            <div className="flex gap-2">
              <input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="e.g. AB7K9P"
                maxLength={8}
                className="flex-1 px-3.5 py-2.5 rounded-lg bg-[var(--bg-panel)] border border-[var(--border-color)] font-mono uppercase font-bold tracking-widest focus:outline-none focus:ring-2 focus:ring-[#81b64c]"
              />
              <button type="submit" className="btn-cb-secondary px-5 py-2.5 text-sm">
                Join
              </button>
            </div>
          </form>

          {/* Other Play Modes */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-4 shadow space-y-2.5">
            <button
              onClick={() => navigate('/bots')}
              className="w-full p-3.5 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] flex items-center gap-3 text-left transition-colors"
            >
              <Bot className="w-7 h-7 text-[#81b64c] shrink-0" />
              <div>
                <div className="font-extrabold text-sm">Play Bots (30+ Unlocked)</div>
                <div className="text-xs text-[var(--text-muted)]">250 – 3200 Elo + Custom Slider</div>
              </div>
            </button>
            <button
              onClick={() => navigate('/play/bot/coach-elena?mode=coach')}
              className="w-full p-3.5 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] flex items-center gap-3 text-left transition-colors"
            >
              <GraduationCap className="w-7 h-7 text-purple-400 shrink-0" />
              <div>
                <div className="font-extrabold text-sm">Coach Match (Free Live Feedback)</div>
                <div className="text-xs text-[var(--text-muted)]">Eval bar, move badges, hints & explanations</div>
              </div>
            </button>
            <button
              onClick={() => navigate('/play/local')}
              className="w-full p-3.5 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] flex items-center gap-3 text-left transition-colors"
            >
              <Users className="w-7 h-7 text-sky-400 shrink-0" />
              <div>
                <div className="font-extrabold text-sm">Pass & Play (Local 2-Player)</div>
                <div className="text-xs text-[var(--text-muted)]">Play side-by-side on the same screen</div>
              </div>
            </button>
            <button
              onClick={() => navigate('/learn?tab=endgames')}
              className="w-full p-3.5 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] flex items-center gap-3 text-left transition-colors"
            >
              <Trophy className="w-7 h-7 text-amber-400 shrink-0" />
              <div>
                <div className="font-extrabold text-sm">Endgame Drills vs Engine</div>
                <div className="text-xs text-[var(--text-muted)]">Lucena, Philidor, K+R mate & more</div>
              </div>
            </button>
          </div>

          {/* Active Live Rooms */}
          {activeRooms.length > 0 && (
            <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl p-5 shadow space-y-2.5">
              <h3 className="font-extrabold text-sm text-[var(--text-muted)] uppercase tracking-wider">
                Live Rooms ({activeRooms.length})
              </h3>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {activeRooms.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)]"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold flex items-center gap-1.5">
                        <span className="font-mono text-[#81b64c]">{r.id}</span>
                        <span className="text-[var(--text-muted)]">• {r.timeControlLabel}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-panel)] uppercase">
                          {r.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">
                        {r.white || 'Open'} vs {r.black || 'Open'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(`${window.location.origin}/play/friend/${r.id}`);
                          setCopiedId(r.id);
                          setTimeout(() => setCopiedId(null), 1500);
                        }}
                        className="p-1.5 rounded bg-[var(--bg-panel)] hover:bg-[var(--bg-hover)]"
                        title="Copy challenge link"
                      >
                        {copiedId === r.id ? <Check className="w-3.5 h-3.5 text-[#81b64c]" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        onClick={() => navigate(`/play/friend/${r.id}`)}
                        className="px-2.5 py-1 rounded text-xs font-bold bg-[#81b64c] text-white flex items-center gap-1"
                      >
                        {r.status === 'active' ? <Eye className="w-3 h-3" /> : null}
                        {r.status === 'active' ? 'Watch' : 'Join'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
