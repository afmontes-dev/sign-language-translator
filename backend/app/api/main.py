from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from app.data_collection.collector import DataCollector
import joblib
import os
import numpy as np

app = FastAPI(title="LSC Translator API")

# Cargar el modelo de ML
MODEL_PATH = os.path.join(os.path.dirname(__file__), "../ml/asl_model.pkl")
try:
    asl_model = joblib.load(MODEL_PATH)
    print(f"✅ Modelo ASL cargado exitosamente desde {MODEL_PATH}")
except Exception as e:
    print(f"⚠️ No se pudo cargar el modelo ASL. Ejecuta 'python -m app.ml.train' primero. Error: {e}")
    asl_model = None


# Allow CORS for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

collector = DataCollector()

class RecordingRequest(BaseModel):
    label: str
    action: str  # "start" or "stop"

@app.post("/api/record")
def toggle_recording(req: RecordingRequest):
    if req.action == "start":
        collector.start_recording(req.label)
        return {"status": "recording started", "label": req.label}
    else:
        collector.stop_recording()
        return {"status": "recording stopped"}

@app.post("/api/train")
def api_train_model():
    from app.ml.train import train_model
    try:
        train_model()
        # Recargar el modelo en memoria global
        global asl_model
        try:
            asl_model = joblib.load(MODEL_PATH)
            print("✅ Modelo recargado exitosamente después del entrenamiento.")
        except Exception as e:
            print(f"Error recargando el modelo: {e}")
        return {"status": "success", "message": "Modelo entrenado y recargado."}
    except Exception as e:
        return {"status": "error", "message": str(e)}

@app.post("/api/reset")
def api_reset_model():
    import glob
    import os
    try:
        # Borrar CSVs
        data_dir = os.path.join(os.path.dirname(__file__), "../../../data/raw")
        csv_files = glob.glob(os.path.join(data_dir, "*.csv"))
        for f in csv_files:
            os.remove(f)
        # Borrar Modelo
        if os.path.exists(MODEL_PATH):
            os.remove(MODEL_PATH)
        global asl_model
        asl_model = None
        print("🗑️ Base de datos y modelo eliminados.")
        return {"status": "success", "message": "Datos borrados"}
    except Exception as e:
        return {"status": "error", "message": str(e)}

@app.websocket("/ws/translate")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    print("Cliente conectado via WebSocket")
    try:
        while True:
            data = await websocket.receive_json()
            landmarks = data.get('landmarks', [])
            timestamp = data.get('timestamp', 0)
            
            if landmarks:
                # Guardar el frame si estamos en modo recolección
                collector.save_frame(timestamp, landmarks)
                
                # Inferencia con el modelo de ML
                if asl_model is not None and len(landmarks) > 0:
                    try:
                        # Extraer los 63 puntos (x, y, z de 21 landmarks) de la primera mano
                        hand = landmarks[0]
                        features = []
                        
                        # Extraer base (muñeca) para hacerlo relativo
                        base_x = hand[0].get('x', 0)
                        base_y = hand[0].get('y', 0)
                        base_z = hand[0].get('z', 0)
                        
                        for point in hand:
                            features.extend([
                                point.get('x', 0) - base_x, 
                                point.get('y', 0) - base_y, 
                                point.get('z', 0) - base_z
                            ])
                            
                        # Normalizar escala (invarianza al tamaño/distancia)
                        max_val = max([abs(f) for f in features]) if features else 1
                        if max_val == 0: max_val = 1
                        features = [f / max_val for f in features]
                            
                        # Predecir
                        features_array = np.array(features).reshape(1, -1)
                        prediction = asl_model.predict(features_array)[0]
                        
                        await websocket.send_json({"prediction": prediction, "status": "ok"})
                    except Exception as e:
                        print(f"Error en predicción: {e}")
                        await websocket.send_json({"prediction": "Error", "status": "error"})
                else:
                    await websocket.send_json({"prediction": "Esperando modelo...", "status": "ok"})
            else:
                 await websocket.send_json({"prediction": "None", "status": "ok"})
    except WebSocketDisconnect:
        print("Cliente desconectado")
