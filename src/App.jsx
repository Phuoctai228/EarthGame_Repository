import React, { useState, useEffect, useRef } from 'react'
import {
  Play,
  Volume2,
  Star,
  RefreshCw,
  Trophy,
  ArrowRight,
  HelpCircle,
  X,
  CheckCircle,
  Home,
  MessageCircle,
  Send,
  Sparkles,
  Lightbulb,
  Music,
  Mic,
  MicOff,
} from 'lucide-react'

// --- DỮ LIỆU CẤU HÌNH ---
const VOCABULARY = [
  { id: 1, en: 'Earth', vi: 'Trái Đất', emoji: '🌍' },
  { id: 2, en: 'Water', vi: 'Nước', emoji: '💧' },
  { id: 3, en: 'Tree', vi: 'Cây cối', emoji: '🌳' },
  { id: 4, en: 'Mountain', vi: 'Núi', emoji: '⛰️' },
  { id: 5, en: 'Cloud', vi: 'Đám mây', emoji: '☁️' },
  { id: 6, en: 'Ocean', vi: 'Đại dương', emoji: '🌊' },
  { id: 7, en: 'Flower', vi: 'Bông hoa', emoji: '🌸' },
  { id: 8, en: 'Animal', vi: 'Động vật', emoji: '🐶' },
  { id: 9, en: 'Sun', vi: 'Mặt trời', emoji: '☀️' },
  { id: 10, en: 'Air', vi: 'Không khí', emoji: '💨' },
]

const ENCOURAGEMENTS = ['Tuyệt vời!', 'Đúng rồi!', 'Bé giỏi lắm!', 'Xuất sắc!', 'Bingo!']

// --- GEMINI API HELPER (Đã sửa để lấy key từ biến môi trường) ---
const callGemini = async (prompt, systemInstruction = '') => {
  // SỬA: Lấy API Key từ biến môi trường của Vite
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY

  if (!apiKey) {
    console.error('Thiếu API Key! Hãy cấu hình VITE_GEMINI_API_KEY trong file .env hoặc trên Vercel.')
    return null
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          systemInstruction: { parts: [{ text: systemInstruction }] },
        }),
      }
    )
    const data = await response.json()
    return data.candidates?.[0]?.content?.parts?.[0]?.text || null
  } catch (error) {
    console.error('Gemini API Error:', error)
    return null
  }
}

// --- HỆ THỐNG ÂM THANH (SFX) ---
const playSound = type => {
  const AudioContext = window.AudioContext || window.webkitAudioContext
  if (!AudioContext) return
  const ctx = new AudioContext()
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.connect(gain)
  gain.connect(ctx.destination)
  const now = ctx.currentTime

  if (type === 'correct') {
    osc.type = 'sine'
    osc.frequency.setValueAtTime(500, now)
    osc.frequency.exponentialRampToValueAtTime(800, now + 0.1)
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(0.1, now + 0.05)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5)
    osc.start(now)
    osc.stop(now + 0.5)
  } else if (type === 'wrong') {
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(150, now)
    osc.frequency.linearRampToValueAtTime(100, now + 0.2)
    gain.gain.setValueAtTime(0.15, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3)
    osc.start(now)
    osc.stop(now + 0.3)
  } else if (type === 'click') {
    osc.type = 'sine'
    osc.frequency.setValueAtTime(300, now)
    gain.gain.setValueAtTime(0.05, now)
    gain.gain.linearRampToValueAtTime(0, now + 0.05)
    osc.start(now)
    osc.stop(now + 0.05)
  } else if (type === 'win') {
    const notes = [261.63, 329.63, 392.0, 523.25]
    notes.forEach((freq, i) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.connect(g)
      g.connect(ctx.destination)
      o.type = 'triangle'
      o.frequency.value = freq
      g.gain.setValueAtTime(0, now + i * 0.15)
      g.gain.linearRampToValueAtTime(0.1, now + i * 0.15 + 0.05)
      g.gain.linearRampToValueAtTime(0, now + i * 0.15 + 0.4)
      o.start(now + i * 0.15)
      o.stop(now + i * 0.15 + 0.4)
    })
  }
}

const speak = (text, lang = 'en-US', onEndCallback = null) => {
  if (!window.speechSynthesis) {
    if (onEndCallback) onEndCallback()
    return
  }

  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = lang
  utterance.rate = lang === 'en-US' ? 0.8 : 1.1
  utterance.pitch = 1.1

  const voices = window.speechSynthesis.getVoices()
  const voice = voices.find(
    v => v.lang.includes(lang.split('-')[0]) && (v.name.includes('Female') || v.name.includes('Google'))
  )
  if (voice) utterance.voice = voice

  if (onEndCallback) {
    utterance.onend = () => {
      onEndCallback()
    }
    setTimeout(() => {
      if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel()
      }
    }, 15000)
  }
  window.speechSynthesis.speak(utterance)
}

// --- Ambient Music ---
const AmbientMusic = ({ isPlaying }) => {
  const audioCtxRef = useRef(null)
  const intervalRef = useRef(null)

  useEffect(() => {
    if (isPlaying) {
      const AudioContext = window.AudioContext || window.webkitAudioContext
      if (!AudioContext) return

      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioContext()
      }

      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume()
      }

      const notes = [261.63, 293.66, 329.63, 392.0, 440.0]

      const playNote = () => {
        if (!audioCtxRef.current) return
        const ctx = audioCtxRef.current
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        const freq = notes[Math.floor(Math.random() * notes.length)]

        osc.frequency.setValueAtTime(freq, ctx.currentTime)
        osc.type = 'sine'
        gain.gain.setValueAtTime(0, ctx.currentTime)
        gain.gain.linearRampToValueAtTime(0.03, ctx.currentTime + 2)
        gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 6)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start()
        osc.stop(ctx.currentTime + 6)
      }

      playNote()
      intervalRef.current = setInterval(playNote, 4000)
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current)
      if (audioCtxRef.current) audioCtxRef.current.suspend()
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [isPlaying])
  return null
}

// --- COMPONENT CHÍNH ---
export default function EarthExplorerFinal() {
  const [screen, setScreen] = useState('home')
  const [score, setScore] = useState(0)
  const [feedback, setFeedback] = useState({ type: null })
  const [musicOn, setMusicOn] = useState(false)

  useEffect(() => {
    window.speechSynthesis.getVoices()
  }, [])

  const goHome = () => {
    window.speechSynthesis.cancel()
    setScreen('home')
    setScore(0)
    setFeedback({ type: null })
  }

  const toggleMusic = () => {
    setMusicOn(!musicOn)
  }

  return (
    <div className="w-full h-screen bg-gradient-to-b from-blue-300 to-green-200 font-sans overflow-hidden select-none touch-manipulation">
      <AmbientMusic isPlaying={musicOn} />
      <div className="absolute inset-0 pointer-events-none opacity-30 z-0">
        <div className="absolute top-10 left-10 text-6xl animate-bounce">☁️</div>
        <div className="absolute top-20 right-20 text-5xl animate-pulse">☀️</div>
        <div className="absolute bottom-10 left-20 text-5xl animate-bounce" style={{ animationDelay: '1s' }}>
          🌳
        </div>
      </div>

      <div className="relative z-10 w-full h-full max-w-md mx-auto bg-white/90 backdrop-blur-md shadow-2xl flex flex-col md:rounded-3xl md:h-[95vh] md:my-[2.5vh] overflow-hidden">
        <div className="bg-blue-600 p-3 flex justify-between items-center text-white shadow-md z-20">
          <div className="flex items-center gap-2 font-bold text-lg cursor-pointer" onClick={goHome}>
            <span>🌍</span> Bé Học Trái Đất
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleMusic}
              className={`p-1.5 rounded-full transition-all ${
                musicOn ? 'bg-green-400 text-white shadow-lg scale-110' : 'bg-blue-800 text-gray-300'
              }`}
              title={musicOn ? 'Tắt nhạc' : 'Bật nhạc'}
            >
              <Music size={16} />
            </button>
            {screen !== 'home' && screen !== 'summary' && screen !== 'ask' && (
              <div className="flex items-center gap-1 bg-blue-800 px-2 py-1 rounded-full text-sm">
                <Star className="w-3 h-3 text-yellow-400 fill-current" />
                <span className="font-bold">{score}</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto relative">
          {screen === 'home' && <HomeScreen setScreen={setScreen} toggleMusic={toggleMusic} musicOn={musicOn} />}
          {screen === 'howto' && <HowToScreen setScreen={setScreen} />}
          {screen === 'ask' && <AskEarthScreen setScreen={setScreen} />}
          {screen === 'r1' && <Round1 setScreen={setScreen} setScore={setScore} setFeedbackGlobal={setFeedback} />}
          {screen === 'r2' && <Round2 setScreen={setScreen} setScore={setScore} setFeedbackGlobal={setFeedback} />}
          {screen === 'r3' && <Round3 setScreen={setScreen} setScore={setScore} setFeedbackGlobal={setFeedback} />}
          {screen === 'summary' && <SummaryScreen score={score} goHome={goHome} />}
        </div>
      </div>

      {feedback.type && (
        <div className="absolute inset-0 z-50 flex items-center justify-center pointer-events-none">
          <div
            className={`transform transition-all duration-500 ${
              feedback.type === 'correct' ? 'scale-110 opacity-100' : 'animate-shake opacity-100'
            }`}
          >
            {feedback.type === 'correct' && (
              <div className="absolute inset-0 flex justify-center items-center">
                <div className="w-64 h-64 bg-yellow-400/20 rounded-full blur-xl animate-pulse absolute"></div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// --- SUB COMPONENTS ---

function HomeScreen({ setScreen, toggleMusic, musicOn }) {
  return (
    <div className="flex flex-col items-center justify-center h-full p-6 text-center space-y-6 animate-fade-in">
      <div className="relative">
        <div className="text-9xl animate-spin-slow">🌍</div>
        <div className="absolute -top-2 -right-2 text-4xl animate-bounce">🚀</div>
      </div>
      <div>
        <h1 className="text-3xl font-bold text-blue-700 mb-2">Hành Tinh Xanh</h1>
        <p className="text-gray-600">Khám phá Trái Đất cùng tiếng Anh!</p>
      </div>
      <div className="flex flex-col gap-3 w-full max-w-xs">
        <button
          onClick={() => {
            playSound('click')
            if (!musicOn) toggleMusic()
            speak('Chào mừng bé! Chúng ta bắt đầu vòng 1 nào.', 'vi-VN', () => setScreen('r1'))
          }}
          className="bg-green-500 hover:bg-green-600 text-white text-xl font-bold py-4 rounded-full shadow-lg transform active:scale-95 transition-all flex items-center justify-center gap-2"
        >
          <Play fill="white" /> Bắt đầu chơi
        </button>
        <button
          onClick={() => {
            playSound('click')
            setScreen('ask')
          }}
          className="bg-purple-500 hover:bg-purple-600 text-white font-bold py-3 rounded-full shadow-md transform active:scale-95 transition-all flex items-center justify-center gap-2 border-2 border-purple-300"
        >
          <MessageCircle size={20} /> Hỏi Trái Đất ✨
        </button>
        <button
          onClick={() => {
            playSound('click')
            setScreen('howto')
          }}
          className="bg-blue-400 hover:bg-blue-500 text-white font-bold py-3 rounded-full shadow-md transform active:scale-95 transition-all flex items-center justify-center gap-2"
        >
          <HelpCircle size={20} /> Cách chơi
        </button>
      </div>
    </div>
  )
}

function AskEarthScreen({ setScreen }) {
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState(null)
  const [loading, setLoading] = useState(false)
  const [isListening, setIsListening] = useState(false)

  const startListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      alert('Trình duyệt không hỗ trợ nhận diện giọng nói. Hãy dùng Google Chrome!')
      return
    }
    const recognition = new SpeechRecognition()
    recognition.lang = 'vi-VN'
    recognition.interimResults = false
    recognition.maxAlternatives = 1

    setIsListening(true)
    playSound('click')

    recognition.onresult = event => {
      const text = event.results[0][0].transcript
      setQuestion(text)
      setIsListening(false)
    }
    recognition.onerror = () => {
      setIsListening(false)
      speak('Tớ không nghe rõ, bé nói lại nhé?', 'vi-VN')
    }
    recognition.onend = () => {
      setIsListening(false)
    }
    recognition.start()
  }

  const handleAsk = async e => {
    e.preventDefault()
    if (!question.trim()) return
    setLoading(true)
    setAnswer(null)
    playSound('click')
    const systemPrompt =
      "Bạn đóng vai là hành tinh Trái Đất thân thiện. Trả lời bé tiểu học ngắn gọn (dưới 40 từ), dễ hiểu, tích cực. Xưng 'Tớ' - 'Bạn nhỏ'."
    const response = await callGemini(question, systemPrompt)
    const finalAnswer = response || 'Ôi, tín hiệu vũ trụ đang bị nghẽn! Bé hỏi lại câu khác nhé?'
    setAnswer(finalAnswer)
    setLoading(false)
    speak(finalAnswer, 'vi-VN')
  }

  return (
    <div className="flex flex-col h-full p-4 bg-purple-50">
      <div className="flex items-center gap-2 mb-4">
        <button onClick={() => setScreen('home')} className="p-2 bg-gray-200 rounded-full hover:bg-gray-300">
          <Home size={20} />
        </button>
        <h2 className="text-xl font-bold text-purple-700">Trò chuyện với Trái Đất</h2>
      </div>
      <div className="flex-1 flex flex-col items-center justify-start space-y-6 overflow-y-auto pb-4">
        <div className={`text-8xl transition-all duration-1000 ${loading ? 'animate-spin' : 'animate-bounce'}`}>🌍</div>
        {answer && (
          <div className="bg-white p-6 rounded-3xl rounded-tl-none shadow-lg border-2 border-purple-200 relative max-w-xs animate-pop-in">
            <p className="text-lg text-gray-800 font-medium leading-relaxed">{answer}</p>
            <button
              onClick={() => speak(answer, 'vi-VN')}
              className="absolute -bottom-4 -right-2 bg-purple-500 p-2 rounded-full text-white shadow hover:bg-purple-600"
            >
              <Volume2 size={16} />
            </button>
          </div>
        )}
        {loading && (
          <div className="text-purple-600 font-bold animate-pulse flex items-center gap-2">
            <Sparkles className="animate-spin" size={20} /> Đang suy nghĩ...
          </div>
        )}
        {isListening && (
          <div className="text-red-500 font-bold animate-pulse flex items-center gap-2 bg-red-100 px-4 py-2 rounded-full shadow-sm border border-red-200">
            <Mic size={20} className="animate-bounce" /> Đang nghe bé nói...
          </div>
        )}
        {!answer && !loading && !isListening && (
          <p className="text-gray-500 text-center px-4">
            "Chào bạn nhỏ! Bé có thể nhập câu hỏi hoặc bấm vào mic để nói chuyện với tớ nhé!"
          </p>
        )}
      </div>
      <form
        onSubmit={handleAsk}
        className="mt-auto w-full bg-white p-2 rounded-2xl shadow-lg border border-purple-100 flex gap-2 items-center"
      >
        <button
          type="button"
          onClick={startListening}
          className={`p-3 rounded-xl transition-all duration-300 ${
            isListening ? 'bg-red-500 text-white shadow-inner scale-95' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          {isListening ? <MicOff size={20} /> : <Mic size={20} />}
        </button>
        <input
          type="text"
          value={question}
          onChange={e => setQuestion(e.target.value)}
          placeholder="Nhập hoặc nói..."
          className="flex-1 p-2 outline-none text-gray-700 bg-transparent"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="bg-purple-500 text-white p-3 rounded-xl hover:bg-purple-600 disabled:bg-gray-300 transition-colors"
        >
          {loading ? (
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
          ) : (
            <Send size={20} />
          )}
        </button>
      </form>
    </div>
  )
}

function HowToScreen({ setScreen }) {
  return (
    <div className="p-6 h-full flex flex-col items-center">
      <h2 className="text-2xl font-bold text-blue-700 mb-6">Cách chơi 🎮</h2>
      <div className="space-y-4 w-full text-left bg-white p-4 rounded-2xl shadow-sm border border-blue-100 mb-6">
        <p className="text-gray-700">
          <strong>Vòng 1:</strong> Học từ vựng.
        </p>
        <p className="text-gray-700">
          <strong>Vòng 2:</strong> Lật thẻ tìm cặp.
        </p>
        <p className="text-gray-700">
          <strong>Vòng 3:</strong> Nối từ vựng.
        </p>
        <p className="text-purple-700 font-bold">
          <strong>Hỏi Trái Đất:</strong> Bấm vào 🎙️ để nói chuyện!
        </p>
      </div>
      <button
        onClick={() => {
          playSound('click')
          setScreen('home')
        }}
        className="bg-gray-200 text-gray-700 px-8 py-3 rounded-full font-bold hover:bg-gray-300"
      >
        Quay lại
      </button>
    </div>
  )
}

function Round1({ setScreen, setScore, setFeedbackGlobal }) {
  const [index, setIndex] = useState(0)
  const card = VOCABULARY[index]
  const [learned, setLearned] = useState(false)

  const playVocab = () => {
    speak(card.en, 'en-US')
    if (!learned) {
      setLearned(true)
      playSound('correct')
    }
  }
  const nextCard = () => {
    playSound('click')
    setScore(s => s + 10)
    setLearned(false)
    setFeedbackGlobal({ type: 'correct' })
    setTimeout(() => setFeedbackGlobal({ type: null }), 500)
    if (index < VOCABULARY.length - 1) setIndex(prev => prev + 1)
    else speak('Chúc mừng bé đã hoàn thành vòng 1! Hãy sẵn sàng cho vòng 2.', 'vi-VN', () => setScreen('r2'))
  }

  return (
    <div className="flex flex-col h-full p-4 items-center">
      <ProgressBar current={index + 1} total={VOCABULARY.length} label="Vòng 1: Học từ vựng" />
      <div className="flex-1 w-full flex flex-col items-center justify-center">
        <div className="bg-white p-8 rounded-3xl shadow-xl border-4 border-blue-200 w-full text-center relative overflow-hidden group">
          <div className="text-9xl mb-6 transform transition-transform group-hover:scale-110 duration-300">
            {card.emoji}
          </div>
          <h3 className="text-4xl font-extrabold text-blue-600 mb-2">{card.en}</h3>
          <p className="text-2xl text-gray-500 font-medium">{card.vi}</p>
          <button
            onClick={playVocab}
            className="mt-6 w-20 h-20 bg-green-500 rounded-full flex items-center justify-center text-white shadow-lg hover:bg-green-600 active:scale-90 transition-all mx-auto animate-bounce-slight"
          >
            <Volume2 size={40} />
          </button>
          <p className="text-sm text-gray-400 mt-2">Bấm loa để nghe</p>
        </div>
      </div>
      <div className="w-full mt-4 h-24 flex items-center justify-center">
        {learned ? (
          <button
            onClick={nextCard}
            className="w-full bg-blue-600 text-white text-xl font-bold py-4 rounded-2xl shadow-lg hover:bg-blue-700 flex items-center justify-center gap-2 animate-pop-in"
          >
            {index < VOCABULARY.length - 1 ? 'Tiếp theo' : 'Hoàn thành'} <ArrowRight />
          </button>
        ) : (
          <p className="text-blue-800 font-medium animate-pulse">Bé hãy bấm vào loa để nghe từ vựng nhé!</p>
        )}
      </div>
    </div>
  )
}

function Round2({ setScreen, setScore, setFeedbackGlobal }) {
  const [cards, setCards] = useState([])
  const [flipped, setFlipped] = useState([])
  const [matched, setMatched] = useState([])
  const [isProcessing, setIsProcessing] = useState(false)
  const [msg, setMsg] = useState('Tìm cặp hình giống nhau!')
  const [msgType, setMsgType] = useState('neutral')

  useEffect(() => {
    const timer = setTimeout(() => speak('Vòng 2. Bé hãy tìm cặp thẻ giống nhau nhé!', 'vi-VN'), 500)
    const selection = VOCABULARY.slice(0, 6)
    let deck = []
    selection.forEach(item => {
      deck.push({ id: `en-${item.id}`, vocabId: item.id, content: item.en, type: 'text', emoji: null })
      deck.push({ id: `vi-${item.id}`, vocabId: item.id, content: null, type: 'emoji', emoji: item.emoji })
    })
    setCards(deck.sort(() => Math.random() - 0.5))
    return () => clearTimeout(timer)
  }, [])

  const handleCardClick = card => {
    if (isProcessing || matched.includes(card.id) || flipped.includes(card)) return
    playSound('click')
    const newFlipped = [...flipped, card]
    setFlipped(newFlipped)

    if (newFlipped.length === 2) {
      setIsProcessing(true)
      const [c1, c2] = newFlipped
      if (c1.vocabId === c2.vocabId) {
        const praise = getRandomPraise()
        setTimeout(() => {
          playSound('correct')
          speak(praise, 'vi-VN')
          setMatched(prev => [...prev, c1.id, c2.id])
          setFlipped([])
          setScore(s => s + 20)
          setMsg(praise)
          setMsgType('success')
          setFeedbackGlobal({ type: 'correct' })
          if (matched.length + 2 === cards.length)
            speak('Tuyệt vời quá! Bé đã hoàn thành vòng 2. Đến vòng 3 nào!', 'vi-VN', () => setScreen('r3'))
          else {
            setIsProcessing(false)
            setTimeout(() => setFeedbackGlobal({ type: null }), 1000)
          }
        }, 500)
      } else {
        setTimeout(() => {
          playSound('wrong')
          setMsg('Thử lại nhé!')
          setMsgType('error')
          setFeedbackGlobal({ type: 'wrong' })
          setTimeout(() => {
            setFlipped([])
            setIsProcessing(false)
            setMsg('Tìm cặp hình giống nhau!')
            setMsgType('neutral')
            setFeedbackGlobal({ type: null })
          }, 1500)
        }, 1000)
      }
    } else if (card.content) speak(card.content, 'en-US')
  }

  return (
    <div className="flex flex-col h-full p-4">
      <ProgressBar current={matched.length / 2} total={cards.length / 2} label="Vòng 2: Lật thẻ nhớ" />
      <div
        className={`text-center my-2 font-bold h-6 transition-colors duration-300 ${
          msgType === 'success' ? 'text-green-600 scale-110' : msgType === 'error' ? 'text-red-500' : 'text-blue-700'
        }`}
      >
        {msg}
      </div>
      <div className="grid grid-cols-3 gap-3 flex-1 content-center">
        {cards.map(card => {
          const isFlipped = flipped.includes(card) || matched.includes(card.id)
          const isMatched = matched.includes(card.id)
          return (
            <button
              key={card.id}
              onClick={() => handleCardClick(card)}
              disabled={isMatched}
              className={`aspect-square rounded-xl shadow-md flex items-center justify-center text-center p-1 transition-all duration-500 transform preserve-3d ${
                isFlipped ? 'rotate-y-0 bg-white border-2' : 'rotate-y-180 bg-blue-500 border-b-4 border-blue-700'
              } ${isMatched ? 'border-green-500 bg-green-50 opacity-80' : isFlipped ? 'border-blue-400' : ''}`}
            >
              {isFlipped ? (
                <div className="flex flex-col items-center animate-fade-in">
                  {card.emoji && <span className="text-3xl">{card.emoji}</span>}
                  {card.content && <span className="font-bold text-gray-700 text-sm break-words">{card.content}</span>}
                </div>
              ) : (
                <span className="text-white text-2xl opacity-50">?</span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Round3({ setScreen, setScore, setFeedbackGlobal }) {
  const [qIndex, setQIndex] = useState(0)
  const [shuffledVocab, setShuffledVocab] = useState([])
  const [currentOptions, setCurrentOptions] = useState([])
  const [selectedOption, setSelectedOption] = useState(null)
  const [isCorrect, setIsCorrect] = useState(null)

  useEffect(() => {
    const timer = setTimeout(() => speak('Vòng 3. Bé hãy chọn nghĩa tiếng Việt đúng nhé!', 'vi-VN'), 500)
    setShuffledVocab([...VOCABULARY].sort(() => Math.random() - 0.5))
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (shuffledVocab.length > 0 && qIndex < shuffledVocab.length) {
      const others = VOCABULARY.filter(v => v.id !== shuffledVocab[qIndex].id)
        .sort(() => Math.random() - 0.5)
        .slice(0, 2)
      setCurrentOptions([shuffledVocab[qIndex], ...others].sort(() => Math.random() - 0.5))
      setSelectedOption(null)
      setIsCorrect(null)
    }
  }, [qIndex, shuffledVocab])

  if (shuffledVocab.length === 0) return null
  const currentQuestion = shuffledVocab[qIndex]

  const handleSelect = opt => {
    if (selectedOption !== null) return
    setSelectedOption(opt.id)
    const correct = opt.id === currentQuestion.id
    setIsCorrect(correct)
    if (correct) {
      playSound('correct')
      playSound('win')
      speak(getRandomPraise(), 'vi-VN')
      setScore(s => s + 30)
      setFeedbackGlobal({ type: 'correct' })
    } else {
      playSound('wrong')
      speak('Ồ không, sai rồi! Bé thử lại nhé.', 'vi-VN')
      setFeedbackGlobal({ type: 'wrong' })
      setTimeout(() => setFeedbackGlobal({ type: null }), 500)
    }
  }

  const handleNext = () => {
    playSound('click')
    setFeedbackGlobal({ type: null })
    if (qIndex < shuffledVocab.length - 1) setQIndex(prev => prev + 1)
    else
      speak('Chúc mừng bé đã hoàn thành xuất sắc tất cả trò chơi!', 'vi-VN', () => {
        setScreen('summary')
        playSound('win')
      })
  }

  return (
    <div className="flex flex-col h-full p-6 items-center">
      <ProgressBar current={qIndex + 1} total={shuffledVocab.length} label="Vòng 3: Nối từ" />
      <div className="w-full bg-white rounded-2xl shadow-lg p-6 mb-6 text-center border-b-4 border-blue-200 mt-4">
        <span className="text-6xl block mb-2">{currentQuestion.emoji}</span>
        <h3 className="text-3xl font-bold text-blue-800">{currentQuestion.en}</h3>
        <p className="text-gray-400 text-sm">nghĩa là gì?</p>
      </div>
      <div className="w-full space-y-3 flex-1">
        {currentOptions.map(opt => {
          let stateClass = 'bg-white border-2 border-gray-200 hover:border-blue-300'
          let icon = null
          if (selectedOption !== null) {
            if (opt.id === currentQuestion.id) {
              stateClass = 'bg-green-100 border-2 border-green-500 shadow-green-200'
              if (selectedOption === opt.id) icon = <CheckCircle className="text-green-600" />
            } else if (selectedOption === opt.id) {
              stateClass = 'bg-red-100 border-2 border-red-500 animate-shake'
              icon = <X className="text-red-600" />
            } else stateClass = 'opacity-50'
          }
          return (
            <button
              key={opt.id}
              onClick={() => handleSelect(opt)}
              disabled={selectedOption !== null}
              className={`w-full p-4 rounded-xl shadow-sm text-left flex items-center justify-between transition-all font-bold text-gray-700 text-lg ${stateClass}`}
            >
              <span>{opt.vi}</span>
              {icon}
            </button>
          )
        })}
      </div>
      <div className="w-full h-20 flex items-center justify-center">
        {isCorrect === true && (
          <div className="animate-pop-in w-full text-center">
            <button
              onClick={handleNext}
              className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold shadow-lg flex items-center justify-center gap-2"
            >
              Tiếp theo <ArrowRight />
            </button>
          </div>
        )}
        {isCorrect === false && (
          <div className="animate-pop-in w-full text-center">
            <button
              onClick={() => {
                playSound('click')
                setSelectedOption(null)
                setIsCorrect(null)
              }}
              className="w-full bg-orange-500 text-white py-3 rounded-xl font-bold shadow-lg flex items-center justify-center gap-2"
            >
              <RefreshCw size={18} /> Thử lại
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function SummaryScreen({ score, goHome }) {
  const [funFact, setFunFact] = useState(null)
  const [loadingFact, setLoadingFact] = useState(false)
  const getFunFact = async () => {
    setLoadingFact(true)
    setFunFact(null)
    const fact = await callGemini(
      "Hãy kể một sự thật thú vị và bất ngờ về Trái Đất (tối đa 2 câu) cho trẻ em tiểu học. Bắt đầu bằng 'Bạn có biết không?'"
    )
    const finalFact = fact || 'Bạn có biết không? Trái Đất là hành tinh duy nhất chúng ta biết có sự sống!'
    setFunFact(finalFact)
    setLoadingFact(false)
    speak(finalFact, 'vi-VN')
  }
  return (
    <div className="flex flex-col items-center justify-center h-full p-6 text-center animate-fade-in bg-white/50 overflow-y-auto">
      <div className="relative mb-6">
        <Trophy className="w-32 h-32 text-yellow-400 drop-shadow-lg animate-bounce" />
        <Star className="w-12 h-12 text-orange-400 absolute -top-2 -right-2 animate-pulse" />
      </div>
      <h1 className="text-4xl font-extrabold text-blue-700 mb-2">Chúc Mừng!</h1>
      <p className="text-gray-600 text-lg mb-6">Bé đã hoàn thành xuất sắc nhiệm vụ.</p>
      <div className="bg-white p-6 rounded-2xl shadow-xl w-full border-2 border-yellow-200 mb-6">
        <p className="text-gray-500 uppercase text-sm font-bold tracking-wider">Tổng Điểm</p>
        <p className="text-6xl font-black text-green-500">{score}</p>
      </div>
      <div className="w-full mb-6">
        {!funFact ? (
          <button
            onClick={getFunFact}
            disabled={loadingFact}
            className="w-full bg-orange-400 hover:bg-orange-500 text-white py-3 rounded-xl font-bold shadow-md flex items-center justify-center gap-2 border-b-4 border-orange-600 active:border-b-0 active:translate-y-1 transition-all"
          >
            {loadingFact ? (
              <Sparkles className="animate-spin" />
            ) : (
              <Lightbulb className="fill-yellow-200 text-yellow-100" />
            )}
            {loadingFact ? 'Đang tìm bí mật...' : 'Bật mí bí mật về Trái Đất ✨'}
          </button>
        ) : (
          <div className="bg-yellow-50 p-4 rounded-xl border border-yellow-200 animate-pop-in text-left">
            <div className="flex justify-between items-start mb-2">
              <span className="font-bold text-orange-600 flex items-center gap-1">
                <Lightbulb size={16} /> Góc Bật Mí
              </span>
              <button onClick={() => speak(funFact, 'vi-VN')}>
                <Volume2 size={18} className="text-orange-400" />
              </button>
            </div>
            <p className="text-gray-700 italic">"{funFact}"</p>
          </div>
        )}
      </div>
      <button
        onClick={() => {
          playSound('click')
          goHome()
        }}
        className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xl font-bold py-4 rounded-full shadow-lg flex items-center justify-center gap-2 transition-transform active:scale-95"
      >
        <Home /> Về trang chủ
      </button>
    </div>
  )
}

function ProgressBar({ current, total, label }) {
  const percent = Math.min(100, (current / total) * 100)
  return (
    <div className="w-full mb-4">
      <div className="flex justify-between text-xs font-bold text-gray-500 mb-1 uppercase tracking-wide">
        <span>{label}</span>
        <span>
          {current}/{total}
        </span>
      </div>
      <div className="w-full h-3 bg-gray-200 rounded-full overflow-hidden shadow-inner">
        <div
          className="h-full bg-green-500 rounded-full transition-all duration-500 ease-out"
          style={{ width: `${percent}%` }}
        ></div>
      </div>
    </div>
  )
}

function getRandomPraise() {
  return ENCOURAGEMENTS[Math.floor(Math.random() * ENCOURAGEMENTS.length)]
}

// CSS Injection
const styles = `
  @keyframes shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-5px) rotate(-5deg); } 75% { transform: translateX(5px) rotate(5deg); } }
  .animate-shake { animation: shake 0.4s cubic-bezier(.36,.07,.19,.97) both; }
  @keyframes pop-in { 0% { opacity: 0; transform: scale(0.5); } 100% { opacity: 1; transform: scale(1); } }
  .animate-pop-in { animation: pop-in 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards; }
  @keyframes spin-slow { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
  .animate-spin-slow { animation: spin-slow 10s linear infinite; }
  .preserve-3d { transform-style: preserve-3d; }
  .rotate-y-180 { transform: rotateY(180deg); }
  .rotate-y-0 { transform: rotateY(0deg); }
`
const styleSheet = document.createElement('style')
styleSheet.innerText = styles
document.head.appendChild(styleSheet)
