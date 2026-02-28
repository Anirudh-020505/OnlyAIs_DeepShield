import { useEffect, useRef, useState } from 'react'

function App() {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const wsRef = useRef(null)
  const [isStreaming, setIsStreaming] = useState(false)
  const [scores, setScores] = useState({ ai_score: 0, fft_score: 0, final_risk: 0 })

  useEffect(() => {
    // 1. Initialize WebSocket Connection
    wsRef.current = new WebSocket('ws://localhost:8000/stream')

    wsRef.current.onopen = () => console.log("WebSocket connected!")
    wsRef.current.onmessage = (event) => {
      const data = JSON.parse(event.data)
      if (data.final_risk) {
        setScores({
          ai_score: data.ai_score,
          fft_score: data.fft_score,
          final_risk: data.final_risk
        })
      }
    }
    
    return () => {
      if (wsRef.current) wsRef.current.close()
    }
  }, [])

  const startWebcam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true })
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.play()
        setIsStreaming(true)
        streamFrames() // Start sending frames
      }
    } catch (err) {
      console.error("Error accessing webcam: ", err)
    }
  }

  const stopWebcam = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const tracks = videoRef.current.srcObject.getTracks()
      tracks.forEach(track => track.stop())
      videoRef.current.srcObject = null
      setIsStreaming(false)
    }
  }

  const streamFrames = () => {
    if (!videoRef.current || !canvasRef.current || !wsRef.current) return

    const canvas = canvasRef.current
    const context = canvas.getContext('2d')
    const video = videoRef.current

    // Send a frame every 100ms (10 FPS) to avoid overloading the CPU
    const intervalId = setInterval(() => {
      if (wsRef.current.readyState === WebSocket.OPEN && video.readyState === video.HAVE_ENOUGH_DATA) {
        // Draw the current video frame onto the invisible canvas
        context.drawImage(video, 0, 0, canvas.width, canvas.height)
        // Compress it to JPEG Base64
        const frameData = canvas.toDataURL('image/jpeg', 0.5)
        
        // Send to FastAPI
        wsRef.current.send(JSON.stringify({ image: frameData }))
      } else {
         if (!isStreaming) clearInterval(intervalId);
      }
    }, 100)
    
    // Stop loop if webcam stops
    return () => clearInterval(intervalId)
  }

  return (
    <div className="min-h-screen p-8">
      <header className="mb-8 border-b border-slate-700 pb-4">
         <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-emerald-400 bg-clip-text text-transparent">
           DeepShield Live
         </h1>
         <p className="text-slate-400">Offline Deepfake Detection System</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Camera Feed */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-slate-800 rounded-xl overflow-hidden border border-slate-700 relative aspect-video flex items-center justify-center">
            
            {/* Live Video Element */}
            <video 
              ref={videoRef} 
              className={`w-full h-full object-cover ${isStreaming ? 'block' : 'hidden'}`}
              autoPlay 
              playsInline 
              muted 
            />
            
            {/* Placeholder when off */}
            {!isStreaming && (
              <div className="text-slate-500 flex flex-col items-center">
                <svg className="w-16 h-16 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                <p>Webcam is offline. 100% Privacy guaranteed.</p>
              </div>
            )}

            {/* Hidden Canvas used for grabbing frames to send to WebSocket */}
            <canvas ref={canvasRef} width="640" height="480" className="hidden" />
          </div>

          <div className="flex gap-4">
            {!isStreaming ? (
              <button 
                onClick={startWebcam}
                className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-medium transition-colors cursor-pointer"
              >
                Start Webcam Mode
              </button>
            ) : (
              <button 
                onClick={stopWebcam}
                className="px-6 py-2 bg-red-600 hover:bg-red-500 rounded-lg font-medium transition-colors cursor-pointer"
              >
                Stop System
              </button>
            )}
          </div>
        </div>

        {/* Right Column: AI Analysis */}
        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 h-fit space-y-6">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse"></span>
            Real-Time Analysis
          </h2>

          <div className="space-y-4">
            
            {/* Score 1 */}
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-sm font-medium text-slate-300">EfficientNetV2 AI Model</span>
                <span className="text-sm font-medium text-blue-400">{(scores.ai_score * 100).toFixed(1)}%</span>
              </div>
              <div className="w-full bg-slate-700 rounded-full h-2.5">
                <div className="bg-blue-500 h-2.5 rounded-full transition-all duration-300" style={{ width: `${scores.ai_score * 100}%` }}></div>
              </div>
            </div>

            {/* Score 2 */}
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-sm font-medium text-slate-300">FFT Frequency Anomalies</span>
                <span className="text-sm font-medium text-purple-400">{(scores.fft_score * 100).toFixed(1)}%</span>
              </div>
              <div className="w-full bg-slate-700 rounded-full h-2.5">
                <div className="bg-purple-500 h-2.5 rounded-full transition-all duration-300" style={{ width: `${scores.fft_score * 100}%` }}></div>
              </div>
            </div>

          </div>

          <hr className="border-slate-700" />
          
          <div className="text-center p-4 rounded-lg bg-slate-900 border border-slate-700">
             <p className="text-sm text-slate-400 mb-1">Final Risk Score</p>
             <p className={`text-4xl font-bold ${scores.final_risk > 0.6 ? 'text-red-500' : 'text-emerald-500'}`}>
               {(scores.final_risk * 100).toFixed(1)}%
             </p>
             <p className="text-xs uppercase tracking-wider text-slate-500 mt-2 font-bold">
               {scores.final_risk > 0.6 ? 'Likely Synthetic' : 'Likely Authentic'}
             </p>
          </div>

        </div>

      </div>
    </div>
  )
}

export default App
