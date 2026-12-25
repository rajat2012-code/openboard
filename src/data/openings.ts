import { OpeningEntry } from '../types';
import { Chess } from 'chess.js';

interface RawOpening {
  eco: string;
  name: string;
  moves: string[];
  category: 'e4' | 'd4' | 'Flank' | 'Other';
  winRate: [number, number, number];
  idea: string;
}

const RAW_OPENINGS: RawOpening[] = [
  { eco: 'A00', name: "Polish (Sokolsky) Opening", moves: ['b4'], category: 'Flank', winRate: [46, 20, 34], idea: 'Immediately fights for queenside space and fianchettoes the dark-squared bishop.' },
  { eco: 'A01', name: "Nimzowitsch-Larsen Attack", moves: ['b3'], category: 'Flank', winRate: [49, 22, 29], idea: 'Prepares Bb2 to apply long-range pressure on the central dark squares.' },
  { eco: 'A04', name: "Réti Opening", moves: ['Nf3'], category: 'Flank', winRate: [51, 25, 24], idea: 'Flexible hypermodern start controlling e5 and d4 without committing pawns.' },
  { eco: 'A06', name: "Réti: King's Indian Attack", moves: ['Nf3', 'd5', 'g3'], category: 'Flank', winRate: [50, 25, 25], idea: 'Aims for a kingside fianchetto setup with Bg2, O-O, d3, and e4.' },
  { eco: 'A10', name: "English Opening", moves: ['c4'], category: 'Flank', winRate: [52, 25, 23], idea: 'Controls d5 from the flank and leads to rich positional battles.' },
  { eco: 'A20', name: "English: Reversed Sicilian", moves: ['c4', 'e5'], category: 'Flank', winRate: [50, 26, 24], idea: 'Plays a Sicilian Defense structure with an extra tempo.' },
  { eco: 'A40', name: "Queen's Pawn Opening", moves: ['d4'], category: 'd4', winRate: [52, 24, 24], idea: 'Stakes an immediate claim in the center protected by the queen.' },
  { eco: 'A45', name: "Trompowsky Attack", moves: ['d4', 'Nf6', 'Bg5'], category: 'd4', winRate: [51, 23, 26], idea: 'Immediately challenges the f6 knight to double Black’s pawns.' },
  { eco: 'A46', name: "Torre Attack", moves: ['d4', 'Nf6', 'Nf3', 'e6', 'Bg5'], category: 'd4', winRate: [50, 27, 23], idea: 'A solid system focusing on central control and kingside pressure.' },
  { eco: 'A48', name: "London System", moves: ['d4', 'Nf6', 'Nf3', 'g6', 'Bf4'], category: 'd4', winRate: [51, 26, 23], idea: 'Builds a rock-solid pawn pyramid with Bf4 outside the chain.' },
  { eco: 'A52', name: "Budapest Gambit", moves: ['d4', 'Nf6', 'c4', 'e5'], category: 'd4', winRate: [53, 22, 25], idea: 'Black sacrifices a pawn for rapid development and active piece play.' },
  { eco: 'A57', name: "Benko Gambit", moves: ['d4', 'Nf6', 'c4', 'c5', 'd5', 'b5'], category: 'd4', winRate: [51, 24, 25], idea: 'Offers a pawn for lasting pressure down the open a- and b-files.' },
  { eco: 'A60', name: "Benoni Defense", moves: ['d4', 'Nf6', 'c4', 'c5', 'd5'], category: 'd4', winRate: [53, 23, 24], idea: 'Creates an asymmetrical pawn structure with queenside counterplay.' },
  { eco: 'A80', name: "Dutch Defense", moves: ['d4', 'f5'], category: 'd4', winRate: [52, 22, 26], idea: 'Immediately fights for the e4 square and kingside attacking chances.' },
  { eco: 'B00', name: "King's Pawn Opening", moves: ['e4'], category: 'e4', winRate: [52, 22, 26], idea: 'Opens lines for the queen and bishop while claiming the center.' },
  { eco: 'B01', name: "Scandinavian Defense", moves: ['e4', 'd5'], category: 'e4', winRate: [53, 21, 26], idea: 'Challenges White’s e4 pawn immediately to open the center early.' },
  { eco: 'B02', name: "Alekhine Defense", moves: ['e4', 'Nf6'], category: 'e4', winRate: [52, 22, 26], idea: 'Provokes White’s pawns forward intending to undermine them later.' },
  { eco: 'B06', name: "Modern Defense", moves: ['e4', 'g6'], category: 'e4', winRate: [52, 22, 26], idea: 'Fianchettoes the dark-squared bishop to sniper the center.' },
  { eco: 'B07', name: "Pirc Defense", moves: ['e4', 'd6', 'd4', 'Nf6', 'Nc3', 'g6'], category: 'e4', winRate: [52, 23, 25], idea: 'Invites White to build a center before striking back with e5 or c5.' },
  { eco: 'B10', name: "Caro-Kann Defense", moves: ['e4', 'c6'], category: 'e4', winRate: [50, 26, 24], idea: 'Prepares d5 while keeping the light-squared bishop free.' },
  { eco: 'B12', name: "Caro-Kann: Advance Variation", moves: ['e4', 'c6', 'd4', 'd5', 'e5'], category: 'e4', winRate: [50, 26, 24], idea: 'White grabs space; Black develops Bf5 before closing with e6.' },
  { eco: 'B13', name: "Caro-Kann: Exchange Variation", moves: ['e4', 'c6', 'd4', 'd5', 'exd5', 'cxd5'], category: 'e4', winRate: [49, 28, 23], idea: 'Leads to balanced pawn structures and active piece play.' },
  { eco: 'B15', name: "Caro-Kann: Main Line", moves: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4'], category: 'e4', winRate: [50, 27, 23], idea: 'Solid classical structure where Black aims for Bf5 or Nf6.' },
  { eco: 'B20', name: "Sicilian Defense", moves: ['e4', 'c5'], category: 'e4', winRate: [49, 24, 27], idea: 'Asymmetrical fight for the d4 square — Black’s sharpest weapon against e4.' },
  { eco: 'B21', name: "Sicilian: Smith-Morra Gambit", moves: ['e4', 'c5', 'd4', 'cxd4', 'c3'], category: 'e4', winRate: [51, 18, 31], idea: 'Sacrifices a pawn for explosive central development and attack.' },
  { eco: 'B22', name: "Sicilian: Alapin Variation", moves: ['e4', 'c5', 'c3'], category: 'e4', winRate: [51, 24, 25], idea: 'Prepares a strong d4 pawn center sidestepping heavy Sicilian theory.' },
  { eco: 'B23', name: "Sicilian: Closed Variation", moves: ['e4', 'c5', 'Nc3'], category: 'e4', winRate: [50, 24, 26], idea: 'Positional setup often pairing Nc3 with g3 and Bg2.' },
  { eco: 'B27', name: "Sicilian: Hyperaccelerated Dragon", moves: ['e4', 'c5', 'Nf3', 'g6'], category: 'e4', winRate: [49, 23, 28], idea: 'Fianchettoes immediately without delaying with d6.' },
  { eco: 'B30', name: "Sicilian: Rossolimo Attack", moves: ['e4', 'c5', 'Nf3', 'Nc6', 'Bb5'], category: 'e4', winRate: [50, 27, 23], idea: 'Avoids open lines and pressures Nc6 positional-style.' },
  { eco: 'B33', name: "Sicilian: Sveshnikov Variation", moves: ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'e5'], category: 'e4', winRate: [50, 28, 22], idea: 'Accepts a backward d6 pawn in exchange for roaring piece activity.' },
  { eco: 'B50', name: "Sicilian: Open Main Line", moves: ['e4', 'c5', 'Nf3', 'd6'], category: 'e4', winRate: [50, 24, 26], idea: 'Prepares to fight in the center while keeping kingside flexibility.' },
  { eco: 'B70', name: "Sicilian: Dragon Variation", moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6'], category: 'e4', winRate: [50, 22, 28], idea: 'Opposite-side castling razor-sharp race between attacks!' },
  { eco: 'B90', name: "Sicilian: Najdorf Variation", moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'], category: 'e4', winRate: [49, 26, 25], idea: 'The king of Sicilians — flexible, sharp, beloved by world champions.' },
  { eco: 'C00', name: "French Defense", moves: ['e4', 'e6'], category: 'e4', winRate: [51, 25, 24], idea: 'Prepares d5 to challenge the center with solid pawn chains.' },
  { eco: 'C01', name: "French: Exchange Variation", moves: ['e4', 'e6', 'd4', 'd5', 'exd5', 'exd5'], category: 'e4', winRate: [49, 29, 22], idea: 'Symmetrical structure giving both sides easy piece development.' },
  { eco: 'C02', name: "French: Advance Variation", moves: ['e4', 'e6', 'd4', 'd5', 'e5'], category: 'e4', winRate: [50, 24, 26], idea: 'White locks space; Black hammers the d4 base with c5 and Nc6.' },
  { eco: 'C11', name: "French: Classical Variation", moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Nf6'], category: 'e4', winRate: [51, 25, 24], idea: 'Rich strategic fight over the e5 and d4 central squares.' },
  { eco: 'C20', name: "King's Pawn Game", moves: ['e4', 'e5'], category: 'e4', winRate: [51, 24, 25], idea: 'Classical symmetrical clash for the heart of the board.' },
  { eco: 'C21', name: "Danish Gambit", moves: ['e4', 'e5', 'd4', 'exd4', 'c3'], category: 'e4', winRate: [51, 18, 31], idea: 'Blazing bishop pair attack aimed directly at f7 and the king.' },
  { eco: 'C23', name: "Bishop's Opening", moves: ['e4', 'e5', 'Bc4'], category: 'e4', winRate: [50, 24, 26], idea: 'Develops the light-squared bishop immediately targeting f7.' },
  { eco: 'C25', name: "Vienna Game", moves: ['e4', 'e5', 'Nc3'], category: 'e4', winRate: [51, 23, 26], idea: 'Defends e4 flexibly while keeping the f2-f4 break alive.' },
  { eco: 'C30', name: "King's Gambit", moves: ['e4', 'e5', 'f4'], category: 'e4', winRate: [52, 19, 29], idea: 'Romantic classic sacrificing the f-pawn to rip open the f-file.' },
  { eco: 'C41', name: "Philidor Defense", moves: ['e4', 'e5', 'Nf3', 'd6'], category: 'e4', winRate: [54, 22, 24], idea: 'Solid but slightly passive; guards e5 with a pawn.' },
  { eco: 'C42', name: "Petrov (Russian) Defense", moves: ['e4', 'e5', 'Nf3', 'Nf6'], category: 'e4', winRate: [49, 32, 19], idea: 'Ultra-solid counterattack aiming straight at White’s e4 pawn.' },
  { eco: 'C44', name: "Scotch Game", moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'], category: 'e4', winRate: [52, 24, 24], idea: 'Immediately blasts open the center to seize active squares.' },
  { eco: 'C45', name: "Scotch Game: Main Line", moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4'], category: 'e4', winRate: [51, 26, 23], idea: 'Central knight leads to lively tactical skirmishes.' },
  { eco: 'C46', name: "Three Knights / Four Knights", moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Nc3'], category: 'e4', winRate: [50, 28, 22], idea: 'Harmonious classical development of knights before bishops.' },
  { eco: 'C47', name: "Four Knights Game", moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Nc3', 'Nf6'], category: 'e4', winRate: [49, 30, 21], idea: 'Balanced, principled opening great for mastering fundamentals.' },
  { eco: 'C50', name: "Italian Game", moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'], category: 'e4', winRate: [51, 24, 25], idea: 'Aims at f7 and prepares rapid castling with central d3 or c3-d4.' },
  { eco: 'C51', name: "Evans Gambit", moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4'], category: 'e4', winRate: [54, 18, 28], idea: 'Sacrifices the b-pawn to seize the center with huge initiative.' },
  { eco: 'C53', name: "Italian: Giuoco Piano", moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'], category: 'e4', winRate: [50, 26, 24], idea: 'The "Quiet Game" that quietly prepares explosive central breaks.' },
  { eco: 'C54', name: "Italian: Giuoco Pianissimo", moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3'], category: 'e4', winRate: [50, 28, 22], idea: 'Slow maneuvering masterpiece played regularly at the GM level.' },
  { eco: 'C55', name: "Two Knights Defense", moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'], category: 'e4', winRate: [50, 24, 26], idea: 'Active counterattack inviting sharp lines like Fried Liver.' },
  { eco: 'C57', name: "Fried Liver / Knight Attack", moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5'], category: 'e4', winRate: [54, 18, 28], idea: 'Directly piles onto the vulnerable f7 square right out of the opening.' },
  { eco: 'C60', name: "Ruy Lopez (Spanish Opening)", moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'], category: 'e4', winRate: [52, 26, 22], idea: 'Indirectly pressures e5 and creates lasting strategic mastery.' },
  { eco: 'C65', name: "Ruy Lopez: Berlin Defense", moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6'], category: 'e4', winRate: [49, 34, 17], idea: 'The famous "Berlin Wall" favored in World Championship matches.' },
  { eco: 'C68', name: "Ruy Lopez: Exchange Variation", moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Bxc6'], category: 'e4', winRate: [51, 28, 21], idea: 'Trades bishop for knight to create a long-term pawn structure edge.' },
  { eco: 'C70', name: "Ruy Lopez: Morphy Defense", moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4'], category: 'e4', winRate: [52, 27, 21], idea: 'The main classical highway of chess strategy.' },
  { eco: 'D00', name: "Queen's Pawn: London Setup", moves: ['d4', 'd5', 'Bf4'], category: 'd4', winRate: [51, 26, 23], idea: 'Reliable system building a strong dark-square grip with e3 and c3.' },
  { eco: 'D02', name: "London System", moves: ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4'], category: 'd4', winRate: [51, 27, 22], idea: 'Easy to learn, tough to crack — fights smoothly for the e5 outpost.' },
  { eco: 'D06', name: "Queen's Gambit", moves: ['d4', 'd5', 'c4'], category: 'd4', winRate: [53, 25, 22], idea: 'Offers the c-pawn to deflect Black’s d5 pawn and rule the center.' },
  { eco: 'D10', name: "Slav Defense", moves: ['d4', 'd5', 'c4', 'c6'], category: 'd4', winRate: [50, 29, 21], idea: 'Rock-solid defense supporting d5 without blocking the c8 bishop.' },
  { eco: 'D20', name: "Queen's Gambit Accepted", moves: ['d4', 'd5', 'c4', 'dxc4'], category: 'd4', winRate: [52, 25, 23], idea: 'Temporarily takes the pawn before fighting back with c5 or e5.' },
  { eco: 'D30', name: "Queen's Gambit Declined", moves: ['d4', 'd5', 'c4', 'e6'], category: 'd4', winRate: [52, 27, 21], idea: 'Classical fortress maintaining the d5 anchor.' },
  { eco: 'D37', name: "QGD: Main Line", moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Nf3'], category: 'd4', winRate: [52, 28, 20], idea: 'Timeless positional duel featuring the minority attack or Carlsbad.' },
  { eco: 'D43', name: "Semi-Slav Defense", moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Nf3', 'c6'], category: 'd4', winRate: [51, 28, 21], idea: 'Combines the best of Slav solidity and QGD tension.' },
  { eco: 'D80', name: "Grünfeld Defense", moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5'], category: 'd4', winRate: [50, 29, 21], idea: 'Allows White a big center only to blast it apart with piece fire.' },
  { eco: 'E00', name: "Catalan Opening", moves: ['d4', 'Nf6', 'c4', 'e6', 'g3'], category: 'd4', winRate: [54, 27, 19], idea: 'Marries the Queen’s Gambit with a razor-sharp Bg2 fianchetto.' },
  { eco: 'E20', name: "Nimzo-Indian Defense", moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'], category: 'd4', winRate: [49, 29, 22], idea: 'Pins Nc3 to dominate the crucial e4 square from move three.' },
  { eco: 'E60', name: "King's Indian Defense", moves: ['d4', 'Nf6', 'c4', 'g6'], category: 'd4', winRate: [52, 23, 25], idea: 'Hypermodern counterpuncher launching thunderous kingside attacks.' },
  { eco: 'E80', name: "King's Indian: Sämisch", moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'f3'], category: 'd4', winRate: [53, 23, 24], idea: 'Clamps down on g4 and builds an imposing attacking pawn wall.' },
  { eco: 'C50', name: "Italian: Stafford Gambit", moves: ['e4', 'e5', 'Nf3', 'Nf6', 'Nxe5', 'Nc6', 'Nxc6', 'dxc6'], category: 'e4', winRate: [58, 12, 30], idea: 'Tricky blitz gambit packed with rapid piece traps and mates.' },
  { eco: 'C20', name: "Scholar's Mate Setup", moves: ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4'], category: 'e4', winRate: [48, 16, 36], idea: 'Early queen assault on f7 — easily refuted with Nf6 or g6.' },
  { eco: 'A40', name: "Englund Gambit", moves: ['d4', 'e5'], category: 'd4', winRate: [58, 14, 28], idea: 'Speculative gambit hoping for quick tactical tricks against d4.' },
];

// Build FEN map at runtime for fast lookup during Game Review
let builtOpenings: OpeningEntry[] | null = null;
let fenToOpeningMap: Map<string, OpeningEntry> | null = null;

function normalizeFenKey(fen: string): string {
  // Position + turn + castling rights (ignore clocks for transpositions)
  return fen.split(' ').slice(0, 3).join(' ');
}

export function getOpenings(): OpeningEntry[] {
  if (builtOpenings) return builtOpenings;
  const list: OpeningEntry[] = [];
  const map = new Map<string, OpeningEntry>();
  for (const raw of RAW_OPENINGS) {
    try {
      const c = new Chess();
      for (const m of raw.moves) {
        c.move(m);
      }
      const entry: OpeningEntry = {
        eco: raw.eco,
        name: raw.name,
        moves: raw.moves,
        fen: c.fen(),
        category: raw.category,
        winRate: { w: raw.winRate[0], d: raw.winRate[1], b: raw.winRate[2] },
        idea: raw.idea,
      };
      list.push(entry);
      map.set(normalizeFenKey(entry.fen), entry);
    } catch {
      // ignore invalid
    }
  }
  builtOpenings = list;
  fenToOpeningMap = map;
  return list;
}

export function lookupOpeningByFen(fen: string): OpeningEntry | null {
  if (!fenToOpeningMap) getOpenings();
  return fenToOpeningMap?.get(normalizeFenKey(fen)) || null;
}

export function detectOpeningFromMoves(sans: string[]): OpeningEntry | null {
  if (!fenToOpeningMap) getOpenings();
  const c = new Chess();
  let lastMatch: OpeningEntry | null = null;
  for (let i = 0; i < Math.min(sans.length, 24); i++) {
    try {
      c.move(sans[i]);
      const match = fenToOpeningMap?.get(normalizeFenKey(c.fen()));
      if (match) lastMatch = match;
    } catch {
      break;
    }
  }
  return lastMatch;
}
