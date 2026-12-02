# Sidat backend

## Setup

Use Python 3.10 or newer. From this directory:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

The trained model is packaged in the project root as `best.pt` from the supplied `best` model folder. The API loads it by default; set `MODEL_PATH` only if the model is stored elsewhere. Start the API with:

```powershell
uvicorn main:app --reload
```

The API runs at `http://localhost:8000`. `GET /health` reports whether the model file is present. `POST /analyze` accepts a video upload, and `POST /analyze-sample` processes the project-root `video_sidat1.mp4`. Both sample at approximately two frames per second and include ByteTrack IDs when tracking succeeds.

The current model output is only detection boxes by frame. It does not identify the head length, associate the same eel across frames, convert pixels to centimeters, or estimate total length and weight. Those steps require the model's class/annotation details, a validated camera calibration method, and a tracking method.
