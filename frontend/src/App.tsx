import { useState, useRef } from 'react'
import CameraView from './components/CameraView'

// Mapa de iconos para UI
const SIGN_ICONS: Record<string, string> = {
  "Thumb_Up": "👍", "Thumb_Down": "👎", "Victory": "✌️",
  "ILoveYou": "🤟", "Open_Palm": "🖐", "Closed_Fist": "✊", "Pointing_Up": "☝️",
}

function App() {
  const [isTranslating, setIsTranslating] = useState(false)
  const [activeTab, setActiveTab] = useState<'translate' | 'record'>('translate')
  
  // Translation State
  const [currentSign, setCurrentSign] = useState<string>("")
  const [wordBuffer, setWordBuffer] = useState<string[]>([])
  const [sentence, setSentence] = useState<string>("")
  const letterTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastAddedRef = useRef<string>("")

  // Recording State
  const [gestureLabel, setGestureLabel] = useState("")
  const [isRecording, setIsRecording] = useState(false)
  const [isTraining, setIsTraining] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  // -- Lógica de Traducción --
  const handleGesture = (gesture: string) => {
    if (activeTab !== 'translate') return; // Ignorar predicciones si estamos grabando
    
    setCurrentSign(gesture)

    if (!gesture || gesture === "None" || gesture === "Esperando modelo...") return

    if (gesture !== lastAddedRef.current) {
      if (letterTimerRef.current) clearTimeout(letterTimerRef.current)
      letterTimerRef.current = setTimeout(() => {
        lastAddedRef.current = gesture
        setWordBuffer(prev => [...prev, gesture])
      }, 1500)
    }
  }

  const addSpace = () => {
    setSentence(prev => prev + wordBuffer.join('') + ' ')
    setWordBuffer([])
    lastAddedRef.current = ""
  }

  const clearAll = () => {
    setSentence("")
    setWordBuffer([])
    setCurrentSign("")
    lastAddedRef.current = ""
    if (letterTimerRef.current) clearTimeout(letterTimerRef.current)
  }

  const handleStop = () => {
    setIsTranslating(false)
    setCurrentSign("")
    lastAddedRef.current = ""
    if (letterTimerRef.current) clearTimeout(letterTimerRef.current)
  }

  // -- Lógica de Recolección (Data Collection) --
  const toggleRecording = async () => {
    const action = isRecording ? "stop" : "start"
    if (action === "start" && !gestureLabel.trim()) {
      alert("Por favor ingresa qué letra o seña vas a grabar (ej. 'A', 'B', 'Hola').")
      return
    }
    
    try {
      const res = await fetch("http://127.0.0.1:8000/api/record", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: gestureLabel.trim().toUpperCase(), action })
      })
      if (res.ok) setIsRecording(!isRecording)
    } catch (e) {
      console.error(e)
      alert("Error conectando con el backend. ¿Está encendido el servidor FastAPI?")
    }
  }

  const triggerTraining = async () => {
    if (!confirm("Esto compilará todos tus datos grabados en un nuevo modelo de IA. ¿Proceder?")) return;
    
    setIsTraining(true);
    try {
      const res = await fetch("http://127.0.0.1:8000/api/train", { method: "POST" })
      if (res.ok) {
        alert("¡IA Re-entrenada con éxito! Tu nuevo modelo ya está activo.");
      } else {
        alert("Hubo un error al entrenar.");
      }
    } catch (e) {
      console.error(e)
      alert("Error al contactar el servidor para entrenar.");
    } finally {
      setIsTraining(false);
    }
  }

  const handleDeleteData = async () => {
    if (!confirm("⚠️ ADVERTENCIA: ¿Estás seguro de borrar TODO lo que has grabado y reiniciar la memoria de la IA a cero? Esto no se puede deshacer.")) return;
    
    setIsDeleting(true);
    try {
      const res = await fetch("http://127.0.0.1:8000/api/reset", { method: "POST" })
      if (res.ok) {
        alert("🗑️ Memoria borrada con éxito. La IA ha olvidado todo y está lista para empezar desde cero.");
      } else {
        alert("Hubo un error al borrar los datos.");
      }
    } catch (e) {
      console.error(e)
      alert("Error al contactar el servidor para borrar.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <>
      <div className="app-background" />
      <div className="ambient-glow-teal" />
      <div className="ambient-glow-amber" />

      <div className="relative z-10 min-h-screen flex flex-col">
        {/* ── HEADER ── */}
        <header className="w-full px-6 py-5 flex items-center justify-between border-b border-white/5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl flex items-center justify-center text-xl"
              style={{ background: 'linear-gradient(135deg, rgba(0,212,177,0.2), rgba(0,212,177,0.05))', border: '1px solid rgba(0,212,177,0.3)' }}>
              🤟
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight" style={{ fontFamily: "'Space Grotesk', sans-serif", color: '#e2e8f0' }}>
                Sign<span style={{ color: '#00d4b1' }}>Bridge</span>
              </h1>
              <p className="text-xs" style={{ color: '#64748b' }}>Traductor ASL en tiempo real</p>
            </div>
          </div>

          <div className="flex bg-slate-900/50 rounded-lg p-1 border border-white/10">
            <button 
              onClick={() => setActiveTab('translate')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'translate' ? 'bg-lsc-primary/20 text-lsc-primary border border-lsc-primary/30' : 'text-slate-400 hover:text-white'}`}
            >
              Traducción
            </button>
            <button 
              onClick={() => setActiveTab('record')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'record' ? 'bg-lsc-amber/20 text-amber-400 border border-amber-400/30' : 'text-slate-400 hover:text-white'}`}
            >
              Entrenamiento (Dataset)
            </button>
          </div>
        </header>

        {/* ── MAIN CONTENT ── */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-8 flex flex-col gap-6">

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">

            {/* ── LEFT: Camera (3 cols) ── */}
            <div className="lg:col-span-3 glass-panel rounded-3xl p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={`status-dot ${isTranslating ? 'active' : 'inactive'}`} />
                  <span className="font-semibold text-sm" style={{ fontFamily: "'Space Grotesk', sans-serif", color: '#e2e8f0' }}>
                    {activeTab === 'translate' ? 'Cámara de Traducción' : 'Cámara de Grabación'}
                  </span>
                </div>
              </div>

              <CameraView isTranslating={isTranslating} onGesture={handleGesture} />

              <button
                onClick={() => isTranslating ? handleStop() : setIsTranslating(true)}
                className={`w-full ${isTranslating ? 'btn-stop' : 'btn-primary'} flex items-center justify-center gap-2`}
              >
                {isTranslating ? 'Detener Cámara' : 'Iniciar Cámara'}
              </button>
            </div>

            {/* ── RIGHT: Dynamic Panel (2 cols) ── */}
            <div className="lg:col-span-2 flex flex-col gap-4">

              {activeTab === 'translate' ? (
                <>
                  {/* TRADUCCION */}
                  <div className="glass-panel rounded-3xl p-5 flex flex-col gap-3 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: '#64748b' }}>
                        Seña Actual
                      </span>
                    </div>

                    <div className="glass-inner flex-1 rounded-2xl p-4 flex flex-col items-center justify-center min-h-[180px] relative">
                      {!isTranslating ? (
                        <div className="text-center" style={{ color: '#1e293b' }}>
                          <div className="text-5xl mb-3 opacity-40">🤚</div>
                          <p className="text-sm" style={{ color: '#334155' }}>Inicia la cámara</p>
                        </div>
                      ) : currentSign && currentSign !== "None" ? (
                        <div key={currentSign} className="letter-display text-center">
                          <div className="text-7xl font-black mb-1" style={{
                            fontFamily: "'Space Grotesk', sans-serif",
                            background: 'linear-gradient(135deg, #00d4b1, #38bdf8)',
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                            backgroundClip: 'text'
                          }}>
                            {currentSign}
                          </div>
                        </div>
                      ) : (
                        <div className="text-center">
                          <p className="text-sm animate-pulse" style={{ color: '#334155' }}>Esperando seña...</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Constructor de palabras */}
                  <div className="glass-panel rounded-3xl p-5 flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: '#64748b' }}>
                        Constructor de Palabras
                      </span>
                      <button onClick={clearAll} className="text-xs px-2 py-0.5 rounded-md text-red-400 bg-red-400/10 hover:bg-red-400/20">
                        Limpiar
                      </button>
                    </div>

                    <div className="glass-inner rounded-xl p-3 min-h-[52px] flex items-center flex-wrap gap-1.5">
                      {sentence && <span className="text-sm font-medium text-slate-400">{sentence}</span>}
                      {wordBuffer.map((letter, i) => <span key={i} className="word-chip">{letter}</span>)}
                    </div>

                    <button
                      onClick={addSpace}
                      disabled={wordBuffer.length === 0}
                      className="text-xs py-2 rounded-xl font-semibold bg-amber-500/10 text-amber-500 border border-amber-500/20 disabled:opacity-30"
                    >
                      + Agregar palabra y espacio
                    </button>
                  </div>
                </>
              ) : (
                <>
                  {/* RECOLECCION DE DATOS */}
                  <div className="glass-panel rounded-3xl p-5 flex flex-col gap-3 flex-1">
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-xs font-semibold uppercase tracking-widest text-amber-500">
                        Entrenar IA Personalizada
                      </span>
                    </div>

                    <p className="text-sm text-slate-400 mb-4">
                      Para que la IA entienda tus propias manos, graba unos segundos de ti mismo haciendo cada letra del abecedario.
                    </p>

                    <div className="space-y-4">
                      <div className="space-y-2">
                        <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">Letra a Grabar</label>
                        <input 
                          type="text" 
                          value={gestureLabel}
                          onChange={(e) => setGestureLabel(e.target.value.toUpperCase())}
                          disabled={isRecording || !isTranslating}
                          className="w-full bg-slate-900 border border-white/10 rounded-xl px-4 py-4 text-center text-2xl font-bold text-white focus:border-amber-500 outline-none transition-colors"
                          placeholder="Ej. A"
                        />
                      </div>

                      <button 
                        onClick={toggleRecording}
                        disabled={!isTranslating}
                        className={`w-full py-4 rounded-xl font-bold transition-all flex justify-center items-center gap-2 ${
                          !isTranslating ? 'bg-slate-800 text-slate-500 cursor-not-allowed' :
                          isRecording 
                            ? 'bg-red-500 text-white animate-pulse shadow-lg shadow-red-500/20'
                            : 'bg-amber-500 text-slate-900 hover:bg-amber-400'
                        }`}
                      >
                        {isRecording ? '🛑 Detener Grabación' : '🔴 Empezar a Grabar'}
                      </button>

                      <div className="pt-6 mt-6 border-t border-white/5 space-y-3">
                        <button 
                          onClick={triggerTraining}
                          disabled={isTraining}
                          className="w-full py-3 rounded-xl font-bold bg-slate-800 text-white hover:bg-slate-700 border border-white/10 flex items-center justify-center gap-2"
                        >
                          {isTraining ? 'Entrenando...' : '🧠 Compilar Modelo IA (Train)'}
                        </button>
                        <button 
                          onClick={handleDeleteData}
                          disabled={isDeleting}
                          className="w-full py-3 rounded-xl font-bold bg-red-500/10 text-red-500 hover:bg-red-500/20 border border-red-500/20 flex items-center justify-center gap-2 transition-colors"
                        >
                          {isDeleting ? 'Borrando...' : '🗑️ Borrar toda la memoria'}
                        </button>
                        <p className="text-xs text-center text-slate-500 mt-2">Usa el botón de borrar para reiniciar desde cero si el modelo se confunde.</p>
                      </div>
                    </div>
                  </div>
                </>
              )}

            </div>
          </div>
        </main>
      </div>
    </>
  )
}

export default App
