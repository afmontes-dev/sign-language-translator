import os
import csv
import time

# Directorio donde se guardarán los datasets (../../../../data/raw)
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "../../../../data/raw")
os.makedirs(DATA_DIR, exist_ok=True)

class DataCollector:
    def __init__(self):
        self.is_recording = False
        self.current_label = ""
        self.csv_file = None
        self.csv_writer = None

    def start_recording(self, label: str):
        if self.is_recording:
            self.stop_recording()
            
        self.is_recording = True
        self.current_label = label
        
        # Archivo con nombre de seña y timestamp para evitar sobreescritura
        filename = f"{label}_{int(time.time())}.csv"
        filepath = os.path.join(DATA_DIR, filename)
        
        self.csv_file = open(filepath, mode='w', newline='')
        self.csv_writer = csv.writer(self.csv_file)
        
        # Cabecera: timestamp, hand_index, y los 21 puntos x, y, z
        header = ["timestamp", "hand_index"]
        for i in range(21):
            header.extend([f"x{i}", f"y{i}", f"z{i}"])
        self.csv_writer.writerow(header)
        
        print(f"🎥 Iniciada recolección de datos para la seña: '{label}' -> {filename}")

    def stop_recording(self):
        if not self.is_recording:
            return
            
        self.is_recording = False
        if self.csv_file:
            self.csv_file.close()
            self.csv_file = None
            self.csv_writer = None
            
        print(f"🛑 Detenida recolección de la seña: '{self.current_label}'")

    def save_frame(self, timestamp: float, landmarks: list):
        if not self.is_recording or not self.csv_writer:
            return
            
        for hand_idx, hand_landmarks in enumerate(landmarks):
            row = [timestamp, hand_idx]
            for point in hand_landmarks:
                row.extend([point.get('x'), point.get('y'), point.get('z')])
            self.csv_writer.writerow(row)
