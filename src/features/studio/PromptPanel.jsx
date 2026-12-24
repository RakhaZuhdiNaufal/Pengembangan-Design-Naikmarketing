import { useState, useEffect, useRef } from 'react';
import { Code2, Sparkles, Clock } from 'lucide-react';
import CopyButton from '../../components/CopyButton.jsx';
import HistoryPanel from './HistoryPanel.jsx';

// Panel output prompt
export default function PromptPanel({
  mode,
  promptText,      // String atau objek
  onGenerate,      // Simpan history
  onRestoreHistory,
  onCopied,        // Event copy
  restoreSignal = 0, // Sinyal restore
  autoShow = false,  // Restore lintas-mode
}) {
  const [showHistory, setShowHistory] = useState(false);
  const [activeTab, setActiveTab] = useState('all');
  const [hasGenerated, setHasGenerated] = useState(autoShow);
  const [streaming, setStreaming] = useState(false);
  const [streamedText, setStreamedText] = useState('');
  const streamTimer = useRef(null);
  const prevModeRef = useRef(mode);
  const prevRestoreRef = useRef(restoreSignal);

  // Reset ganti mode
  useEffect(() => {
    const isRestore = restoreSignal !== prevRestoreRef.current;
    if (mode !== prevModeRef.current && !isRestore) {
      setActiveTab('all');
      setHasGenerated(false);
      setStreaming(false);
      setStreamedText('');
      if (streamTimer.current) { clearTimeout(streamTimer.current); streamTimer.current = null; }
    }
    prevModeRef.current = mode;
  }, [mode, restoreSignal]);

  // Auto-show restore
  useEffect(() => {
    if (restoreSignal === 0 || restoreSignal === prevRestoreRef.current) return;
    prevRestoreRef.current = restoreSignal;
    if (streamTimer.current) { clearTimeout(streamTimer.current); streamTimer.current = null; }
    setActiveTab('all');
    setShowHistory(false);
    setStreaming(false);
    setStreamedText('');
    setHasGenerated(true); // Tanpa klik Generate
  }, [restoreSignal]);

  useEffect(() => () => { if (streamTimer.current) clearTimeout(streamTimer.current); }, []);

  // Normalize prompt
  let fullText = '';
  let sections = null;
  if (mode === 'typography' && promptText && typeof promptText === 'object' && promptText.sections) {
    fullText = JSON.stringify(promptText.json, null, 2);
    sections = promptText.sections;
  } else if (typeof promptText === 'object' && promptText !== null) {
    fullText = JSON.stringify(promptText, null, 2);
  } else {
    fullText = String(promptText || '');
  }

  // Tampilan tab
  let liveDisplay = fullText;
  if (sections && activeTab !== 'all') {
    const sec = sections.find((s) => s.key === activeTab);
    if (sec) liveDisplay = sec.text;
  }

  // Teks dirender
  const renderText = !hasGenerated ? '' : streaming ? streamedText : liveDisplay;

  const handleGenerate = () => {
    if (streamTimer.current) { clearTimeout(streamTimer.current); streamTimer.current = null; }
    setHasGenerated(true);
    setStreaming(true);
    setStreamedText('');
    const target = liveDisplay;
    const CHUNK = Math.max(32, Math.floor(target.length / 50));   // ~50 frames total
    let pos = 0;
    const step = () => {
      pos = Math.min(target.length, pos + CHUNK);
      setStreamedText(target.slice(0, pos));
      if (pos < target.length) {
        streamTimer.current = setTimeout(step, 16);
      } else {
        setStreaming(false);
        streamTimer.current = null;
      }
    };
    step();
    if (typeof onGenerate === 'function') onGenerate();
  };

  const charCount = renderText.length;
  const lineCount = renderText ? renderText.split('\n').length : 0;
  const canCopy = hasGenerated && !streaming;

  return (
    <div className="surface overflow-hidden flex flex-col h-full">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border bg-bg-elev/40 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-md bg-accent-sm flex items-center justify-center shrink-0">
            <Code2 className="w-3.5 h-3.5 text-accent" />
          </div>
          <div className="leading-tight min-w-0">
            <div className="text-sm font-semibold truncate">Output Prompt</div>
            <div className="text-xs text-text-mut">
              {mode === 'banner'
                ? 'JSON Banner'
                : mode === 'thumbnail'
                ? 'Text Brief'
                : mode === 'typography'
                ? 'JSON + 8 Sections'
                : mode === 'menufb'
                ? 'JSON Menu F&B'
                : mode === 'facecard'
                ? 'Face Card Brief'
                : mode === 'gridfeed'
                ? 'Brief 9 Feed'
                : 'Copy Brief'}
            </div>
          </div>
        </div>
        {/* Riwayat + Salin duduk di kepala kartu, seperti konsep. Generate
            tetap di kaki kartu: ia aksi utama panel ini dan dipakai juga
            lewat tab yang sedang terbuka. */}
        <div className="flex items-center gap-2 shrink-0">
          <button onClick={() => setShowHistory((s) => !s)} className="btn-ghost" title="Riwayat">
            <Clock className="w-3.5 h-3.5" /> {showHistory ? 'Tutup' : 'Riwayat'}
          </button>
          <CopyButton
            getText={() => renderText}
            label="Salin"
            primary={false}
            onCopied={canCopy ? onCopied : undefined}
            className={canCopy ? '' : 'opacity-50 pointer-events-none'}
          />
        </div>
      </div>

      {/* Tab section */}
      {sections && !showHistory && (
        <div className="px-3 py-2 border-b border-border overflow-x-auto hide-scrollbar shrink-0">
          <div className="flex gap-1 min-w-max">
            <SectionTab active={activeTab === 'all'} onClick={() => setActiveTab('all')} label="ALL JSON" />
            {sections.map((s) => (
              <SectionTab
                key={s.key}
                active={activeTab === s.key}
                onClick={() => setActiveTab(s.key)}
                label={s.label}
              />
            ))}
          </div>
        </div>
      )}

      {/* Body */}
      <div className="flex-1 overflow-hidden flex flex-col">
        {showHistory ? (
          <div className="flex-1 overflow-y-auto p-3">
            <HistoryPanel onRestore={onRestoreHistory} onClose={() => setShowHistory(false)} />
          </div>
        ) : !hasGenerated ? (
          <EmptyPrompt>Isi form dulu, lalu klik Generate Prompt.</EmptyPrompt>
        ) : (
          <pre className="codeblock flex-1 overflow-auto m-3 mb-2 !p-3 text-[11px]">
            {renderText}
            {streaming && <span className="text-accent animate-pulse">█</span>}
          </pre>
        )}
      </div>

      {/* Footer actions */}
      {!showHistory && (
        <div className="px-3 py-3 border-t border-border bg-bg-elev/40 flex items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-text-mut">
            {hasGenerated && `${charCount.toLocaleString('id-ID')} karakter · ${lineCount} baris`}
          </div>
          <button onClick={handleGenerate} className="btn-primary !py-2 !px-3 text-xs" disabled={streaming}>
            <Sparkles className="w-3.5 h-3.5" /> {streaming ? 'Menyusun…' : hasGenerated ? 'Generate Ulang' : 'Generate Prompt'}
          </button>
        </div>
      )}
    </div>
  );
}

function SectionTab({ active, onClick, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-active={active}
      className="tab !px-3 !py-1.5 !text-[10px] mono uppercase tracking-widest whitespace-nowrap"
    >
      {label}
    </button>
  );
}

export function EmptyPrompt({ children }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-1.5 p-6 text-center">
      <div className="mb-1.5 w-11 h-11 rounded-full bg-accent-sm flex items-center justify-center">
        <Code2 className="w-5 h-5 text-accent" />
      </div>
      <p className="text-sm font-semibold text-text">Prompt belum dibuat</p>
      <p className="text-xs text-text-mut">{children}</p>
    </div>
  );
}
