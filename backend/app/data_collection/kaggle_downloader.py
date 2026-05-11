import os
from dotenv import load_dotenv

# Cargar variables de entorno desde .env
load_dotenv()

# Asegurar que las variables de Kaggle están configuradas antes de importar la librería
if not os.getenv("KAGGLE_USERNAME") or not os.getenv("KAGGLE_KEY"):
    print("❌ ERROR: No se encontraron KAGGLE_USERNAME o KAGGLE_KEY en el archivo .env")
    print("Por favor, configura tu archivo backend/.env con tus credenciales de Kaggle.")
    exit(1)

import kaggle

def download_asl_alphabet():
    """Descarga el dataset grassknoted/asl-alphabet de Kaggle y lo extrae."""
    dataset_name = "grassknoted/asl-alphabet"
    
    # Rutas relativas al proyecto
    base_dir = os.path.dirname(os.path.abspath(__file__))
    download_path = os.path.join(base_dir, "../../../data/raw")
    os.makedirs(download_path, exist_ok=True)
    
    print(f"📥 Iniciando descarga del dataset: {dataset_name}...")
    print(f"📂 Destino: {download_path}")
    print("⏳ Esto puede tardar varios minutos dependiendo de tu conexión (aprox 1GB)...")
    
    try:
        kaggle.api.dataset_download_files(dataset_name, path=download_path, unzip=True)
        print("✅ ¡Descarga y extracción completadas con éxito!")
        print("📁 Los archivos deberían estar listos en data/raw/asl_alphabet_train/asl_alphabet_train")
    except Exception as e:
        print(f"❌ Ocurrió un error al descargar el dataset: {e}")

if __name__ == "__main__":
    download_asl_alphabet()
