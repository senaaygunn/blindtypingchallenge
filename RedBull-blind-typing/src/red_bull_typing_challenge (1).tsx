import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Trophy, ShieldAlert, X, Download, Trash2, Edit2, Check, ChevronRight } from 'lucide-react';

// --- TYPES ---
interface PlayerScore {
  id: string;
  name: string;
  wpm: number;
  accuracy: number;
  netWpm: number;
  score: number;
  phrasesCompleted: number;
  timestamp: number;
}

type GameState = 'start' | 'countdown' | 'playing' | 'result';

// --- CONSTANTS ---
const GAME_DURATION = 60; // 60 seconds
const TARGET_NET_WPM = 60; // Net WPM required for 100 points
const ADMIN_PIN = "2026";

// Sequential Phrase Engine - Short, punchy Turkish phrases
const PHRASE_POOL = [
  "Red Bull kanatlandırır.", "Toprak Razgatlıoğlu", "Tam gaz ileri.", "Fren yapma.", 
  "Limitleri zorla.", "Pole pozisyonu", "Start ışıkları söndü.", "Son viraj.", 
  "Şampiyonluk için.", "Tam zamanında.", "Adrenalin yükseliyor.", "Gazı aç.", 
  "Ritmini koru.", "Zirveye çık.", "Yarış şimdi başlıyor.", "Odaklan ve hızlan.", 
  "Her saniye önemli.", "Farkını ortaya koy.", "Kanatlarını aç.", "Sonuna kadar git.", 
  "Yarışın ruhu.", "Zamana karşı.", "Full speed.", "Race mode.", 
  "Ready to race.", "Finish çizgisi.", "Şampiyon gibi.", "Limitleri aş.", 
  "Virajı mükemmel al.", "Start verildi.", "Max Verstappen", "Red Bull Racing", 
  "F1 Paddock", "Pit stop", "Damalı bayrak", "Grid", "Zirvedeki yerini al.",
  "Hız tutkusu.", "Sınırları aş.", "Zaman daralıyor.", "Saniyeler akıyor.", 
  "Mükemmel zamanlama.", "Ofis olimpiyatları.", "Rekoru kır.", "Şampiyonun kalbi.", 
  "Motor sporları.", "Son düzlük.", "Kaskını tak.", "Sıfırdan yüze.", 
  "Pist senin.", "Sıralama turları.", "En hızlı tur.", "Kusursuz tur.",
  "Gözünü yoldan ayırma.", "Direksiyon sende.", "Vites büyüt.", 
  "Fark yarat.", "Liderliği al.", "Sınırların ötesinde.", 
  "Zafer senin.", "Yarış pilotu.", "Podyum heyecanı.", "Hız kesmeden."
];

const generateId = () => Math.random().toString(36).substring(2, 9);

const shuffleArray = (array: string[]) => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

const getPerformanceCategory = (score: number) => {
  if (score >= 90) return { label: "POLE POSITION", color: "text-[#FFC20F]" };
  if (score >= 75) return { label: "FRONT ROW", color: "text-slate-300" };
  if (score >= 60) return { label: "RACE PACE", color: "text-[#001C3D]" };
  if (score >= 40) return { label: "QUALIFYING", color: "text-orange-500" };
  return { label: "WARM UP", color: "text-[#E00034]" };
};

export default function RedBullTypingChallenge() {
  // Navigation & Core State
  const [gameState, setGameState] = useState<GameState>('start');
  const [playerName, setPlayerName] = useState('');
  const [leaderboard, setLeaderboard] = useState<PlayerScore[]>([]);
  
  // Sequential Phrase Engine State
  const [activePhrases, setActivePhrases] = useState<string[]>([]);
  const [currentPhraseIndex, setCurrentPhraseIndex] = useState(0);
  const [phraseTypedData, setPhraseTypedData] = useState<boolean[]>([]);
  
  // Global Telemetry Trackers
  const [totalCharsTyped, setTotalCharsTyped] = useState(0);
  const [totalCorrectChars, setTotalCorrectChars] = useState(0);
  const [completedPhrasesCount, setCompletedPhrasesCount] = useState(0);
  
  const [timeLeft, setTimeLeft] = useState(GAME_DURATION);
  const [countdown, setCountdown] = useState(3);
  
  // Accurate Timing Refs
  const startTimeRef = useRef<number>(0);
  const timerFrameRef = useRef<number>(0);

  // Live Telemetry
  const [liveWpm, setLiveWpm] = useState(0);
  const [liveAccuracy, setLiveAccuracy] = useState(100);
  const [liveNetWpm, setLiveNetWpm] = useState(0);

  // Final Result Object State (SINGLE SOURCE OF TRUTH)
  const [finalResult, setFinalResult] = useState<PlayerScore | null>(null);

  // Admin State
  const [showAdmin, setShowAdmin] = useState(false);
  const [adminPin, setAdminPin] = useState('');
  const [isAdminAuth, setIsAdminAuth] = useState(false);
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [editNameValue, setEditNameValue] = useState('');

  // Refs for auto-focusing
  const nameInputRef = useRef<HTMLInputElement>(null);
  const typingAreaRef = useRef<HTMLDivElement>(null);
  const nextPlayerBtnRef = useRef<HTMLButtonElement>(null);

  // Load Leaderboard on mount
  useEffect(() => {
    const saved = localStorage.getItem('redbull_typing_leaderboard');
    if (saved) {
      try {
        setLeaderboard(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load leaderboard");
      }
    }
    if (nameInputRef.current) nameInputRef.current.focus();
  }, []);

  // Save Leaderboard on change
  useEffect(() => {
    localStorage.setItem('redbull_typing_leaderboard', JSON.stringify(leaderboard));
  }, [leaderboard]);

  // Admin Shortcut (Ctrl + Shift + A)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setShowAdmin(prev => !prev);
        if (!showAdmin) setAdminPin('');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showAdmin]);

  // Auto-focus management
  useEffect(() => {
    if (gameState === 'start' && nameInputRef.current) {
      nameInputRef.current.focus();
    } else if (gameState === 'playing' && typingAreaRef.current) {
      typingAreaRef.current.focus();
    } else if (gameState === 'result' && nextPlayerBtnRef.current) {
      nextPlayerBtnRef.current.focus();
    }
  }, [gameState]);

  const startGame = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!playerName.trim()) return;
    
    // Setup random phrases for this session
    setActivePhrases(shuffleArray(PHRASE_POOL));
    setCurrentPhraseIndex(0);
    setPhraseTypedData([]);
    
    setTotalCharsTyped(0);
    setTotalCorrectChars(0);
    setCompletedPhrasesCount(0);
    
    setTimeLeft(GAME_DURATION);
    setLiveWpm(0);
    setLiveAccuracy(100);
    setLiveNetWpm(0);
    setFinalResult(null); // Clear previous result
    
    setCountdown(3);
    setGameState('countdown');
  };

  // Pre-Race Countdown
  useEffect(() => {
    if (gameState === 'countdown') {
      if (countdown > 0) {
        const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
        return () => clearTimeout(timer);
      } else {
        setGameState('playing');
        startTimeRef.current = Date.now();
      }
    }
  }, [gameState, countdown]);

  // High-Precision Race Timer
  const gameLoop = useCallback(() => {
    if (gameState !== 'playing') return;

    const elapsedMs = Date.now() - startTimeRef.current;
    const remainingSeconds = Math.max(0, GAME_DURATION - (elapsedMs / 1000));
    
    setTimeLeft(remainingSeconds);

    if (remainingSeconds <= 0) {
      endRace(); // Trigger exact end of session calculations
    } else {
      timerFrameRef.current = requestAnimationFrame(gameLoop);
    }
  }, [gameState, totalCharsTyped, totalCorrectChars, completedPhrasesCount, playerName]);

  useEffect(() => {
    if (gameState === 'playing') {
      timerFrameRef.current = requestAnimationFrame(gameLoop);
    }
    return () => cancelAnimationFrame(timerFrameRef.current);
  }, [gameState, gameLoop]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    if (gameState !== 'playing') return;

    // Prevent browser shortcuts
    if (e.key === ' ' || e.key === 'Backspace' || e.key.startsWith('Arrow')) {
      e.preventDefault();
    }
    
    // Ignore navigation/modifier keys entirely
    if (e.key === 'Backspace' || e.key.startsWith('Arrow') || e.ctrlKey || e.altKey || e.metaKey) return;
    
    // Only accept single character keys (including Turkish chars)
    if (e.key.length !== 1) return;

    const currentPhrase = activePhrases[currentPhraseIndex];
    if (!currentPhrase) return;

    const charIndexInPhrase = phraseTypedData.length;
    
    const expectedChar = currentPhrase[charIndexInPhrase];
    const isCorrect = e.key === expectedChar;

    const newTypedData = [...phraseTypedData, isCorrect];
    
    // Update global telemetry
    const newTotalTyped = totalCharsTyped + 1;
    const newTotalCorrect = totalCorrectChars + (isCorrect ? 1 : 0);
    
    setTotalCharsTyped(newTotalTyped);
    setTotalCorrectChars(newTotalCorrect);
    
    // Calculate Live Stats
    const elapsedMins = (Date.now() - startTimeRef.current) / 1000 / 60;
    if (elapsedMins > 0) {
      const grossWpm = Math.round((newTotalTyped / 5) / elapsedMins);
      const accuracy = Math.round((newTotalCorrect / newTotalTyped) * 100);
      const netWpm = Math.max(0, Math.round(grossWpm * (accuracy / 100)));

      setLiveWpm(grossWpm);
      setLiveAccuracy(accuracy);
      setLiveNetWpm(netWpm);
    }

    // Check if phrase is complete (Sequential Engine)
    if (newTypedData.length >= currentPhrase.length) {
      // Move instantly to next phrase without delay
      setCompletedPhrasesCount(prev => prev + 1);
      setCurrentPhraseIndex(prev => (prev + 1) % activePhrases.length);
      setPhraseTypedData([]); // Reset for next phrase
    } else {
      setPhraseTypedData(newTypedData);
    }

  }, [gameState, activePhrases, currentPhraseIndex, phraseTypedData, totalCharsTyped, totalCorrectChars]);

  const endRace = () => {
    cancelAnimationFrame(timerFrameRef.current);
    
    // 1. Calculate EXACT final statistics from state at 00:00
    const elapsedMins = GAME_DURATION / 60;
    
    // Only calculate if they typed something, otherwise stay zero
    const finalGrossWpm = totalCharsTyped > 0 ? Math.round((totalCharsTyped / 5) / elapsedMins) : 0;
    const finalAccuracy = totalCharsTyped > 0 ? Math.round((totalCorrectChars / totalCharsTyped) * 100) : 0;
    
    // Net WPM = Gross WPM * (Accuracy / 100)
    const rawNetWpm = finalGrossWpm * (finalAccuracy / 100);
    const finalNetWpm = Math.max(0, parseFloat(rawNetWpm.toFixed(1)));
    
    // Score = (Net WPM / 60) * 100. Max 100.
    const finalCalculatedScore = Math.min(100, Math.round((finalNetWpm / TARGET_NET_WPM) * 100));

    // 2. Create Single Source of Truth Result Object
    const newScore: PlayerScore = {
      id: generateId(),
      name: playerName.trim().toUpperCase(),
      wpm: finalGrossWpm,
      accuracy: finalAccuracy,
      netWpm: finalNetWpm,
      score: finalCalculatedScore,
      phrasesCompleted: completedPhrasesCount,
      timestamp: Date.now()
    };

    // 3. Set the active result for the UI
    setFinalResult(newScore);

    // 4. Update Leaderboard (Sort logic)
    setLeaderboard(prev => {
      const updated = [...prev, newScore].sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (b.netWpm !== a.netWpm) return b.netWpm - a.netWpm;
        return b.accuracy - a.accuracy;
      });
      return updated;
    });

    // 5. Navigate to Result Screen
    setGameState('result');
    setTimeLeft(0);
  };

  const nextPlayer = () => {
    // Reset ONLY active session data, preserve leaderboard and finalResult history
    setPlayerName('');
    setActivePhrases([]);
    setCurrentPhraseIndex(0);
    setPhraseTypedData([]);
    setTotalCharsTyped(0);
    setTotalCorrectChars(0);
    setCompletedPhrasesCount(0);
    setTimeLeft(GAME_DURATION);
    setLiveWpm(0);
    setLiveAccuracy(100);
    setLiveNetWpm(0);
    setFinalResult(null);
    setGameState('start');
  };

  const handleAdminAuth = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminPin === ADMIN_PIN) setIsAdminAuth(true);
    else setAdminPin('');
  };

  const exportCsv = () => {
    const headers = "Position,Name,WPM,Accuracy,Net WPM,Score,Phrases,Date\n";
    const rows = leaderboard.map((s, i) => 
      `${i + 1},"${s.name}",${s.wpm},${s.accuracy}%,${s.netWpm},${s.score},${s.phrasesCompleted},${new Date(s.timestamp).toLocaleString()}`
    ).join("\n");
    const blob = new Blob([headers + rows], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rb_typing_export_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  const renderStartScreen = () => (
    <div className="w-full h-full bg-[#F8F9FA] flex flex-col justify-between items-center px-12 py-16 animate-in fade-in duration-700">
      
      {/* TOP: Minimal Branding */}
      <div className="w-full flex justify-start items-center gap-4">
        <div className="flex gap-1">
          <div className="w-3 h-3 bg-[#001C3D]"></div>
          <div className="w-3 h-3 bg-[#E00034] flex items-center justify-center">
            <div className="w-1 h-1 bg-[#FFC20F] rounded-full"></div>
          </div>
        </div>
        <span className="text-slate-400 font-bold uppercase tracking-[0.3em] text-[10px]">Office Olympics</span>
      </div>

      {/* CENTER: Clean, Spacious Challenge Area */}
      <div className="flex flex-col items-center w-full max-w-2xl mt-[-5%]">
        
        {/* Typography Block */}
        <div className="text-center mb-16 flex flex-col items-center">
          <h1 className="text-6xl font-black tracking-tight text-[#001C3D] uppercase leading-none">
            Blind Typing
          </h1>
          <h2 className="text-xl font-bold tracking-[0.4em] text-[#001C3D] uppercase mt-4">
            Challenge
          </h2>
          <p className="text-xs text-slate-400 font-bold tracking-[0.2em] mt-8 uppercase">
            60 saniye boyunca sınırlarını zorla.
          </p>
        </div>

        {/* Form Block */}
        <form onSubmit={startGame} className="w-full flex flex-col items-center gap-12">
          <div className="w-full max-w-[340px] flex flex-col items-center">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-4">
              Player Name
            </label>
            <input
              ref={nameInputRef}
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value.toUpperCase())}
              className="w-full bg-transparent border-b-2 border-slate-300 text-center text-3xl font-black pb-2 uppercase tracking-widest focus:outline-none focus:border-[#E00034] transition-colors placeholder:text-slate-200 text-[#001C3D]"
              maxLength={15}
              autoComplete="off"
              spellCheck="false"
            />
          </div>
          
          <button
            type="submit"
            disabled={!playerName.trim()}
            className="w-full max-w-[340px] h-16 bg-[#001C3D] text-white text-sm font-black uppercase tracking-[0.2em] hover:bg-[#E00034] transition-colors disabled:opacity-20 disabled:hover:bg-[#001C3D] disabled:cursor-not-allowed flex items-center justify-center gap-3"
          >
            Start Race <ChevronRight className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* BOTTOM: Minimal Info */}
      <div className="w-full flex justify-center">
        <div className="flex items-center gap-6 text-[10px] font-bold text-slate-400 uppercase tracking-[0.3em]">
          <span>60 SEC</span>
          <div className="w-1 h-1 bg-slate-300 rounded-full"></div>
          <span>100 POINTS MAX</span>
          <div className="w-1 h-1 bg-slate-300 rounded-full"></div>
          <span>1 PLAYER</span>
        </div>
      </div>
    </div>
  );

  const renderTypingArea = () => {
    const currentPhrase = activePhrases[currentPhraseIndex] || "";
    
    return (
      <div 
        className="w-full h-full flex flex-col outline-none focus:outline-none bg-[#F8F9FA] justify-between p-12"
        tabIndex={0}
        ref={typingAreaRef}
        onKeyDown={handleKeyDown}
      >
        {/* Top: Live Telemetry */}
        <div className="flex justify-between items-start w-full">
          <div className="flex gap-16">
            <div>
              <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mb-1">Time</span>
              <span className={`block text-5xl font-black font-mono leading-none tracking-tighter ${timeLeft <= 5 ? 'text-[#E00034] animate-pulse' : timeLeft <= 15 ? 'text-[#FFC20F]' : 'text-[#001C3D]'}`}>
                {timeLeft.toFixed(1)}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mb-1">Driver</span>
              <span className="block text-xl text-[#001C3D] font-black uppercase tracking-widest leading-none mt-2">
                {playerName}
              </span>
            </div>
          </div>
          
          <div className="flex gap-16 text-right">
            <div>
              <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mb-1">WPM</span>
              <span className="block text-3xl font-black font-mono leading-none text-[#001C3D] tracking-tighter">{liveWpm}</span>
            </div>
            <div>
              <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mb-1">Accuracy</span>
              <span className="block text-3xl font-black font-mono leading-none text-[#001C3D] tracking-tighter">{liveAccuracy}%</span>
            </div>
            <div>
              <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mb-1">Net WPM</span>
              <span className="block text-3xl font-black font-mono leading-none text-[#E00034] tracking-tighter">{liveNetWpm}</span>
            </div>
          </div>
        </div>

        {/* Center: Hero Typing Phrase */}
        <div className="flex-1 flex flex-col items-center justify-center w-full px-20">
          <div 
            key={currentPhraseIndex} // Forces CSS re-render on phrase change for instant feedback
            className="text-[4rem] lg:text-[5rem] xl:text-[6rem] leading-[1.1] font-semibold tracking-tight text-center max-w-[90%]"
          >
            {currentPhrase.split('').map((char, index) => {
              let charClass = "text-slate-300"; // un-typed default
              
              if (index < phraseTypedData.length) {
                charClass = phraseTypedData[index] 
                  ? "text-[#001C3D]" // Correct
                  : "text-[#E00034] opacity-90 decoration-[#E00034] decoration-[6px] underline-offset-8 underline"; // Incorrect
              } else if (index === phraseTypedData.length) {
                // Active Cursor Character
                charClass = "text-[#001C3D] border-b-[8px] border-[#E00034] bg-slate-200/50 pb-1";
              }
              
              return (
                <span key={index} className={`transition-all duration-75 ${charClass}`}>
                  {char}
                </span>
              );
            })}
          </div>
        </div>

        {/* Bottom: Minimal spacer to balance design */}
        <div className="h-20 w-full flex justify-center items-end">
           <span className="text-[10px] text-slate-300 font-bold uppercase tracking-[0.3em]">Typing Session Active</span>
        </div>
      </div>
    );
  };

  const renderResultScreen = () => {
    // STRICTLY use finalResult. If null, don't render to prevent zero-bugs.
    if (!finalResult) return null;

    const category = getPerformanceCategory(finalResult.score);

    return (
      <div className="w-full h-full flex bg-[#F8F9FA] animate-in slide-in-from-bottom-12 duration-700">
        
        {/* Left Side: Score & Stats (Premium Layout) */}
        <div className="w-1/2 h-full flex flex-col p-16 xl:p-20 justify-between border-r border-slate-200">
          <div>
            <h2 className="text-3xl font-black tracking-widest text-[#001C3D] uppercase">Race Complete</h2>
            <div className="mt-16">
              <p className="text-slate-400 font-bold tracking-[0.3em] uppercase text-[10px] mb-4">Final Score</p>
              <div className="flex items-baseline gap-4">
                <span className="text-[9rem] xl:text-[11rem] font-black text-[#001C3D] font-mono tracking-tighter leading-none">{finalResult.score}</span>
                <span className="text-3xl text-slate-400 font-black font-mono tracking-widest">/ 100</span>
              </div>
              <div className={`mt-8 inline-block border-2 border-current px-6 py-2 ${category.color} text-xl font-black uppercase tracking-[0.3em]`}>
                {category.label}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-y-12 gap-x-8 mb-12">
            <div>
              <p className="text-slate-400 font-bold uppercase text-[10px] tracking-[0.2em] mb-2">Gross Speed</p>
              <p className="text-3xl font-black text-[#001C3D] font-mono">{finalResult.wpm} <span className="text-sm text-slate-400 font-sans tracking-widest">WPM</span></p>
            </div>
            <div>
              <p className="text-slate-400 font-bold uppercase text-[10px] tracking-[0.2em] mb-2">Precision</p>
              <p className="text-3xl font-black text-[#001C3D] font-mono">{finalResult.accuracy}<span className="text-2xl text-slate-400">%</span></p>
            </div>
            <div>
              <p className="text-slate-400 font-bold uppercase text-[10px] tracking-[0.2em] mb-2">Net Pace</p>
              <p className="text-3xl font-black text-[#E00034] font-mono">{finalResult.netWpm.toFixed(1)} <span className="text-sm text-slate-400 font-sans tracking-widest text-[#001C3D]">WPM</span></p>
            </div>
            <div>
              <p className="text-slate-400 font-bold uppercase text-[10px] tracking-[0.2em] mb-2">Phrases Cleared</p>
              <p className="text-3xl font-black text-[#001C3D] font-mono">{finalResult.phrasesCompleted}</p>
            </div>
          </div>
        </div>

        {/* Right Side: Timing Leaderboard */}
        <div className="w-1/2 h-full flex flex-col p-16 xl:p-20 bg-white">
          <div className="flex justify-between items-center mb-16">
            <h3 className="text-xl font-black text-[#001C3D] uppercase tracking-widest">Live Standings</h3>
            <button
              ref={nextPlayerBtnRef}
              onClick={nextPlayer}
              className="bg-[#001C3D] text-white px-8 py-4 font-black uppercase tracking-[0.2em] text-sm hover:bg-[#E00034] transition-colors"
            >
              Next Player
            </button>
          </div>

          <div className="flex-1 flex flex-col gap-2 overflow-y-auto pr-4">
            <div className="grid grid-cols-12 gap-4 pb-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100">
              <div className="col-span-2">Pos</div>
              <div className="col-span-4">Driver</div>
              <div className="col-span-2 text-right">Net</div>
              <div className="col-span-2 text-right">Acc</div>
              <div className="col-span-2 text-right text-[#001C3D]">Score</div>
            </div>
            
            {leaderboard.slice(0, 10).map((player, index) => {
              const isCurrent = player.id === finalResult.id;
              
              return (
                <div 
                  key={player.id} 
                  className={`grid grid-cols-12 gap-4 items-center p-4 transition-all 
                    ${isCurrent ? 'bg-[#001C3D] text-white shadow-xl scale-[1.02] origin-left' : 'bg-transparent text-[#001C3D] border-b border-slate-50 hover:bg-slate-50'}
                  `}
                >
                  <div className={`col-span-2 font-black text-xl font-mono ${isCurrent ? 'text-[#FFC20F]' : (index < 3 ? 'text-[#E00034]' : 'text-slate-300')}`}>
                    P{index + 1}
                  </div>
                  <div className="col-span-4 font-black text-lg uppercase tracking-wide truncate">
                    {player.name}
                  </div>
                  <div className={`col-span-2 text-right font-mono font-bold text-base ${isCurrent ? 'text-slate-300' : 'text-slate-400'}`}>
                    {player.netWpm.toFixed(1)}
                  </div>
                  <div className={`col-span-2 text-right font-mono font-bold text-base ${isCurrent ? 'text-slate-300' : 'text-slate-400'}`}>
                    {player.accuracy}%
                  </div>
                  <div className={`col-span-2 text-right font-black font-mono text-2xl ${isCurrent ? 'text-[#FFC20F]' : 'text-[#001C3D]'}`}>
                    {player.score}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const renderAdminPanel = () => {
    if (!showAdmin) return null;
    return (
      <div className="fixed inset-0 bg-[#001C3D]/95 z-50 flex items-center justify-center p-12 backdrop-blur-sm">
        <div className="bg-white w-full max-w-6xl h-[80vh] flex flex-col shadow-2xl">
          <div className="bg-[#111827] text-white p-6 flex justify-between items-center shrink-0">
            <div className="flex items-center gap-4">
              <ShieldAlert className="w-6 h-6 text-[#E00034]" />
              <h2 className="text-xl font-black uppercase tracking-[0.2em]">Operator Terminal</h2>
            </div>
            <button onClick={() => setShowAdmin(false)} className="text-slate-400 hover:text-white transition-colors">
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="flex-1 overflow-hidden flex flex-col bg-slate-50">
            {!isAdminAuth ? (
              <form onSubmit={handleAdminAuth} className="m-auto w-full max-w-md bg-white p-12 shadow-sm text-center">
                <p className="font-black text-[#001C3D] text-lg uppercase tracking-[0.2em] mb-8">Access Pin</p>
                <input
                  type="password"
                  value={adminPin}
                  onChange={(e) => setAdminPin(e.target.value)}
                  className="w-full text-center text-3xl p-4 border-b-2 border-slate-300 focus:border-[#001C3D] focus:outline-none tracking-[0.5em] font-mono mb-8 bg-transparent"
                  autoFocus
                />
                <button type="submit" className="w-full bg-[#001C3D] text-white font-black uppercase tracking-widest py-4 hover:bg-[#E00034] transition-colors">
                  Unlock
                </button>
              </form>
            ) : (
              <div className="flex flex-col h-full">
                <div className="flex gap-4 p-4 bg-white border-b border-slate-200 shrink-0">
                  <button onClick={exportCsv} className="flex items-center gap-2 bg-[#001C3D] text-white px-4 py-3 font-black uppercase text-[10px] tracking-widest hover:bg-[#111827] transition-colors">
                    <Download className="w-4 h-4" /> Export CSV
                  </button>
                  <button onClick={() => { if(confirm("Clear leaderboard?")) setLeaderboard([]); }} className="flex items-center gap-2 bg-red-100 text-red-600 px-4 py-3 font-black uppercase text-[10px] tracking-widest hover:bg-red-200 transition-colors">
                    <Trash2 className="w-4 h-4" /> Clear All
                  </button>
                  <button onClick={() => { nextPlayer(); setShowAdmin(false); }} className="flex items-center gap-2 bg-slate-100 text-slate-600 px-4 py-3 font-black uppercase text-[10px] tracking-widest hover:bg-slate-200 transition-colors ml-auto">
                    Force Reset Session
                  </button>
                </div>

                <div className="flex-1 overflow-auto p-6">
                  <table className="w-full text-left bg-white border border-slate-200 text-sm">
                    <thead className="sticky top-0 bg-slate-100 border-b-2 border-slate-300 z-10">
                      <tr className="text-slate-500 font-bold uppercase tracking-widest text-[10px]">
                        <th className="p-4">Pos</th>
                        <th className="p-4">Driver</th>
                        <th className="p-4">Phrases</th>
                        <th className="p-4">Net WPM</th>
                        <th className="p-4">Accuracy</th>
                        <th className="p-4 text-[#001C3D]">Score</th>
                        <th className="p-4 text-right">Delete</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaderboard.map((player, index) => (
                        <tr key={player.id} className="border-b border-slate-100 hover:bg-slate-50">
                          <td className="p-4 font-mono font-bold text-slate-400">{index + 1}</td>
                          <td className="p-4 font-black text-[#001C3D] uppercase tracking-wide">{player.name}</td>
                          <td className="p-4 font-mono text-slate-500">{player.phrasesCompleted}</td>
                          <td className="p-4 font-mono text-slate-800">{player.netWpm}</td>
                          <td className="p-4 font-mono text-slate-800">{player.accuracy}%</td>
                          <td className="p-4 font-mono font-black text-[#001C3D]">{player.score}</td>
                          <td className="p-4 text-right">
                            <button onClick={() => setLeaderboard(prev => prev.filter(s => s.id !== player.id))} className="text-red-400 hover:text-red-600">
                              <Trash2 className="w-4 h-4 inline" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="w-screen h-screen overflow-hidden bg-[#F8F9FA] flex flex-col font-sans selection:bg-[#E00034] selection:text-white">
      {gameState === 'start' && renderStartScreen()}
      
      {gameState === 'countdown' && (
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#F8F9FA]">
          <div className="text-[12rem] font-black uppercase tracking-tighter text-[#001C3D] animate-in zoom-in duration-300">
            {countdown === 0 ? 'GO!' : countdown}
          </div>
        </div>
      )}

      {gameState === 'playing' && renderTypingArea()}
      {gameState === 'result' && renderResultScreen()}

      {renderAdminPanel()}
    </div>
  );
}