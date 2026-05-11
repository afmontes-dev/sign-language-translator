import os
import glob
import csv
import cv2
import mediapipe as mp
from time import time

mp_hands = mp.solutions.hands

def process_kaggle_dataset():
    """Recorre las imágenes de Kaggle, extrae landmarks con MediaPipe y genera CSVs."""
    base_dir = os.path.dirname(os.path.abspath(__file__))
    # La estructura típica del dataset extraído
    dataset_path = os.path.join(base_dir, "../../../data/raw/asl_alphabet_train/asl_alphabet_train")
    output_dir = os.path.join(base_dir, "../../../data/raw")
    
    if not os.path.exists(dataset_path):
        print(f"❌ Error: No se encontró la carpeta del dataset en {dataset_path}")
        print("Asegúrate de haber ejecutado kaggle_downloader.py primero.")
        return

    # Configuramos MediaPipe para imágenes estáticas (más precisión, un poco más lento)
    with mp_hands.Hands(
        static_image_mode=True,
        max_num_hands=1,
        min_detection_confidence=0.5
    ) as hands:
        
        # Obtener todas las carpetas (letras A-Z, space, del, nothing)
        letters = [d for d in os.listdir(dataset_path) if os.path.isdir(os.path.join(dataset_path, d))]
        
        total_processed = 0
        total_failed = 0
        
        for letter in sorted(letters):
            if letter in ['del', 'nothing', 'space']:
                continue # Por ahora nos enfocamos en el abecedario A-Z
                
            letter_dir = os.path.join(dataset_path, letter)
            images = glob.glob(os.path.join(letter_dir, "*.jpg"))
            
            if not images:
                continue
                
            # Archivo CSV de salida para esta letra
            # Usamos un sufijo _kaggle para no sobreescribir tus pruebas manuales si no quieres
            csv_path = os.path.join(output_dir, f"{letter}_kaggle_{int(time())}.csv")
            
            # Definir cabeceras (label, x0, y0, z0 ... x20, y20, z20)
            headers = ["label"]
            for i in range(21):
                headers.extend([f"x{i}", f"y{i}", f"z{i}"])
            
            print(f"⚙️ Procesando letra '{letter}' ({len(images)} imágenes encontradas)...")
            
            with open(csv_path, mode="w", newline="") as f:
                writer = csv.writer(f)
                writer.writerow(headers)
                
                success_count = 0
                for img_path in images:
                    # Leer imagen con OpenCV
                    image = cv2.imread(img_path)
                    if image is None:
                        continue
                        
                    # Convertir BGR a RGB para MediaPipe
                    image_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
                    
                    # Extraer landmarks
                    results = hands.process(image_rgb)
                    
                    if results.multi_hand_landmarks:
                        # Asumimos una mano (max_num_hands=1)
                        hand_landmarks = results.multi_hand_landmarks[0]
                        row = [letter]
                        for lm in hand_landmarks.landmark:
                            row.extend([lm.x, lm.y, lm.z])
                        
                        writer.writerow(row)
                        success_count += 1
                        total_processed += 1
                    else:
                        total_failed += 1
            
            print(f"   ✅ Guardados {success_count} ejemplos válidos en CSV.")
            
    print("-" * 50)
    print("🎉 PROCESAMIENTO MASIVO COMPLETADO 🎉")
    print(f"Total imágenes convertidas a coordenadas: {total_processed}")
    print(f"Imágenes ignoradas (mano no detectada): {total_failed}")
    print("¡Ahora puedes ir a la interfaz web y presionar 'Compilar Modelo' para entrenar con estos datos!")

if __name__ == "__main__":
    process_kaggle_dataset()
