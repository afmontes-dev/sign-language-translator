import { useEffect, useRef, useState } from 'react';
import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

interface CameraViewProps {
  isTranslating: boolean;
  onGesture: (gesture: string) => void;
}

export default function CameraView({ isTranslating, onGesture }: CameraViewProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognizerRef = useRef<HandLandmarker | null>(null);
  const requestRef = useRef<number>(0);
  const wsRef = useRef<WebSocket | null>(null);

  // Manejo de conexión WebSocket al Backend
  useEffect(() => {
    if (isTranslating) {
      const ws = new WebSocket('ws://127.0.0.1:8000/ws/translate');
      ws.onopen = () => console.log('Conectado al Backend de ASL');
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.prediction && data.prediction !== "Esperando modelo...") {
             onGesture(data.prediction);
          }
        } catch (e) {
          console.error("Error parseando mensaje:", e);
        }
      };
      ws.onerror = (err) => console.error("WebSocket error:", err);
      wsRef.current = ws;
    } else {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    }

    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, [isTranslating, onGesture]);

  // Inicializar MediaPipe Gesture Recognizer
  useEffect(() => {
    const initializeMediaPipe = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm"
        );
        
        const recognizer = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: "/hand_landmarker.task", 
            delegate: "GPU"
          },
          runningMode: "VIDEO",
          numHands: 2,
          minHandDetectionConfidence: 0.5,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5
        });
        
        recognizerRef.current = recognizer;
        console.log("HandLandmarker initialized for ML Backend");
      } catch (err) {
        console.error("Error initializing MediaPipe:", err);
        setError("Error al cargar la IA de ASL. ¿Descargaste el archivo .task?");
      }
    };
    
    initializeMediaPipe();

    return () => {
      if (recognizerRef.current) {
        recognizerRef.current.close();
      }
    };
  }, []);

  // Manejar cámara
  useEffect(() => {
    let stream: MediaStream | null = null;

    const startCamera = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ 
          video: { width: 1280, height: 720, facingMode: "user" } 
        });
        
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            videoRef.current?.play();
            setIsCameraReady(true);
          };
        }
      } catch (err) {
        console.error("Error accessing camera:", err);
        setError("No se pudo acceder a la cámara.");
      }
    };

    if (isTranslating) {
      startCamera();
    } else {
      if (videoRef.current && videoRef.current.srcObject) {
        const currentStream = videoRef.current.srcObject as MediaStream;
        currentStream.getTracks().forEach(track => track.stop());
        videoRef.current.srcObject = null;
      }
      setIsCameraReady(false);
      onGesture("");
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    return () => {
      if (stream) stream.getTracks().forEach(track => track.stop());
    };
  }, [isTranslating]);

  // Bucle de inferencia
  useEffect(() => {
    if (!isTranslating || !isCameraReady || !recognizerRef.current) return;

    let lastVideoTime = -1;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');

    const renderLoop = async () => {
      if (!video || !canvas || !ctx || !recognizerRef.current) return;

      if (canvas.width !== video.videoWidth) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }

      const startTimeMs = performance.now();
      
      if (video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        
        const results = recognizerRef.current.detectForVideo(video, startTimeMs);
        
        ctx.save();
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        if (results.landmarks) {
          // Enviar landmarks al backend si el socket está abierto
          if (results.landmarks.length > 0 && wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ 
              landmarks: results.landmarks,
              timestamp: startTimeMs
            }));
          } else if (results.landmarks.length === 0) {
             onGesture("None"); // No hay mano
          }

          for (const landmarks of results.landmarks) {
            drawLandmarks(ctx, landmarks, canvas.width, canvas.height);
          }
        }
        ctx.restore();
      }

      requestRef.current = requestAnimationFrame(renderLoop);
    };

    requestRef.current = requestAnimationFrame(renderLoop);

    return () => cancelAnimationFrame(requestRef.current);
  }, [isTranslating, isCameraReady]);

  const drawLandmarks = (ctx: CanvasRenderingContext2D, landmarks: any[], width: number, height: number) => {
    // Colores coherentes con el nuevo diseño: teal y sky
    ctx.strokeStyle = "rgba(0, 212, 177, 0.8)";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";

    const connections = [
      [0,1],[1,2],[2,3],[3,4],
      [0,5],[5,6],[6,7],[7,8],
      [5,9],[9,10],[10,11],[11,12],
      [9,13],[13,14],[14,15],[15,16],
      [13,17],[0,17],[17,18],[18,19],[19,20]
    ];

    for (const [start, end] of connections) {
      if (landmarks[start] && landmarks[end]) {
        ctx.beginPath();
        ctx.moveTo(landmarks[start].x * width, landmarks[start].y * height);
        ctx.lineTo(landmarks[end].x * width, landmarks[end].y * height);
        ctx.stroke();
      }
    }

    for (const point of landmarks) {
      ctx.beginPath();
      ctx.arc(point.x * width, point.y * height, 5, 0, 2 * Math.PI);
      ctx.fillStyle = "rgba(56, 189, 248, 0.9)";
      ctx.fill();
      // Halo de brillo
      ctx.beginPath();
      ctx.arc(point.x * width, point.y * height, 8, 0, 2 * Math.PI);
      ctx.fillStyle = "rgba(0, 212, 177, 0.15)";
      ctx.fill();
    }
  };

  return (
    <div
      className={`w-full aspect-video rounded-2xl flex items-center justify-center relative overflow-hidden transition-all duration-500 ${
        isTranslating ? 'camera-active-border' : ''
      }`}
      style={{ background: 'rgba(6, 13, 26, 0.8)', border: isTranslating ? undefined : '1px solid rgba(255,255,255,0.05)' }}
    >
      {!isTranslating && !error && (
        <div className="absolute z-10 text-center">
          <div className="text-4xl mb-2 opacity-20">📷</div>
          <p className="text-xs" style={{ color: '#1e293b' }}>El video aparecerá aquí</p>
        </div>
      )}
      
      {error && (
        <div className="absolute z-10 p-4 text-center rounded-xl max-w-sm" style={{ background: 'rgba(251,113,133,0.1)', border: '1px solid rgba(251,113,133,0.2)' }}>
          <p className="text-sm" style={{ color: '#fb7185' }}>{error}</p>
        </div>
      )}

      <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" playsInline style={{ transform: 'scaleX(-1)', opacity: isCameraReady ? 1 : 0 }}></video>
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full object-cover z-20 pointer-events-none" style={{ transform: 'scaleX(-1)' }}></canvas>

      {isTranslating && !isCameraReady && !error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-10" style={{ background: 'rgba(6,13,26,0.8)' }}>
          <div className="w-10 h-10 rounded-full border-2 border-t-transparent animate-spin mb-3" style={{ borderColor: '#00d4b1', borderTopColor: 'transparent' }}></div>
          <p className="text-xs" style={{ color: '#00d4b1' }}>Iniciando cámara...</p>
        </div>
      )}
    </div>
  );
}
