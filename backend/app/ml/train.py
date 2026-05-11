import os
import glob
import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score
import joblib

# Rutas
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "../../../../data/raw")
MODEL_PATH = os.path.join(BASE_DIR, "asl_model.pkl")

def create_synthetic_data():
    """Genera datos sintéticos para A-Z si el usuario no ha grabado datos reales."""
    print("⚠️ No se encontraron archivos CSV reales en data/raw/.")
    print("⚠️ Generando un dataset sintético básico para compilar el modelo inicial...")
    
    data = []
    labels = []
    alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    
    for letter in alphabet:
        # Generar 100 muestras sintéticas por letra
        for _ in range(100):
            # 21 puntos * 3 coordenadas (x,y,z) = 63 features
            # Se genera ruido aleatorio como placeholder
            features = np.random.rand(63).tolist()
            data.append(features)
            labels.append(letter)
            
    df = pd.DataFrame(data)
    df['label'] = labels
    return df

def load_real_data():
    """Carga los archivos CSV grabados por el usuario en data/raw/."""
    csv_files = glob.glob(os.path.join(DATA_DIR, "*.csv"))
    if not csv_files:
        return None
        
    print(f"📥 Encontrados {len(csv_files)} archivos de datos reales.")
    
    all_data = []
    total_files = len(csv_files)
    for idx, file in enumerate(csv_files):
        if idx > 0 and idx % 10 == 0:
            print(f"   ⏳ Procesando archivo {idx}/{total_files}...")
        try:
            df = pd.read_csv(file)
            # Extraer el label del nombre del archivo (ej. dataset_a_12345.csv -> a -> A)
            filename = os.path.basename(file)
            label = filename.split('_')[0].upper()
            
            # Asumimos que las columnas son: timestamp, hand_index, x0, y0, z0, ..., x20, y20, z20
            # Queremos solo las features (63 columnas de coordenadas)
            feature_cols = [col for col in df.columns if col.startswith(('x', 'y', 'z'))]
            
            if len(feature_cols) != 63:
                print(f"Saltando {file}: formato incorrecto ({len(feature_cols)} features)")
                continue
                
            features_df = df[feature_cols].copy()
            
            # --- NORMALIZACIÓN DE LANDMARKS (El secreto de la precisión) ---
            # 1. Hacer que las coordenadas sean relativas a la muñeca (punto 0)
            # 2. Escalar para que el tamaño de la mano no importe (distancia a la cámara)
            # Usamos to_numpy(copy=True) para evitar el error "output array is read-only"
            vals = features_df.to_numpy(copy=True)
            # IMPORTANTE: .copy() para no perder el valor base cuando i=0 lo modifique a 0
            base_x = vals[:, 0:1].copy()
            base_y = vals[:, 1:2].copy()
            base_z = vals[:, 2:3].copy()
            
            for i in range(21):
                vals[:, i*3] -= base_x[:, 0]
                vals[:, i*3+1] -= base_y[:, 0]
                vals[:, i*3+2] -= base_z[:, 0]
            
            # Normalizar por el valor absoluto máximo de cada frame
            max_vals = np.max(np.abs(vals), axis=1, keepdims=True)
            max_vals[max_vals == 0] = 1 # Evitar división por cero
            vals = vals / max_vals
            
            features_df[feature_cols] = vals
            # -----------------------------------------------------------------
            
            features_df['label'] = label
            all_data.append(features_df)
            
        except Exception as e:
            print(f"Error leyendo {file}: {e}")
            
    if not all_data:
        return None
        
    return pd.concat(all_data, ignore_index=True)

def preprocess_features(df):
    """Extrae las features (X) y labels (y)"""
    y = df['label']
    X = df.drop('label', axis=1)
    return X, y

def train_model():
    print("🚀 Iniciando entrenamiento del modelo ASL...")
    
    # 1. Cargar Datos
    df = load_real_data()
    if df is None:
        df = create_synthetic_data()
        
    X, y = preprocess_features(df)
    
    # 2. Dividir Dataset
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    
    # 3. Entrenar Random Forest
    print("🧠 Entrenando RandomForestClassifier...")
    clf = RandomForestClassifier(n_estimators=100, max_depth=15, random_state=42, n_jobs=-1)
    clf.fit(X_train, y_train)
    
    # 4. Evaluar
    y_pred = clf.predict(X_test)
    acc = accuracy_score(y_test, y_pred)
    print(f"✅ Entrenamiento completado. Precisión (Accuracy): {acc:.2%}")
    
    # 5. Guardar Modelo
    joblib.dump(clf, MODEL_PATH)
    print(f"💾 Modelo guardado exitosamente en: {MODEL_PATH}")

if __name__ == "__main__":
    train_model()
