import base64
import filecmp
import logging
import os
import tempfile
from pathlib import Path
from threading import Lock
from time import monotonic
from uuid import uuid4

import cv2
from fastapi import BackgroundTasks, Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool

if __package__:
    from .auth import origins, require_session, router as auth_router
    from .history import router as history_router
else:
    from auth import origins, require_session, router as auth_router
    from history import router as history_router


PROJECT_DIR = Path(__file__).resolve().parent.parent
MODEL_PATH = Path(os.getenv("MODEL_PATH", PROJECT_DIR / "best.pt"))
SAMPLE_VIDEO_PATH = PROJECT_DIR / "video_sidat1.mp4"
TRACKER_PATH = Path(__file__).with_name("sidat_deepocsort.yaml")
UPLOAD_TRACKER_PATH = Path(__file__).with_name("sidat_upload_tracktrack.yaml")
MAX_UPLOAD_BYTES = 500 * 1024 * 1024
ALLOWED_EXTENSIONS = {".mp4", ".mov", ".avi", ".mkv"}

app = FastAPI(title="Sidat Video Analysis API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)
app.include_router(auth_router)
app.include_router(history_router)
model = None
analysis_lock = Lock()
jobs_lock = Lock()
analysis_jobs = {}
logger = logging.getLogger("uvicorn.error")


def get_model():
    global model
    if model is None:
        if not MODEL_PATH.is_file():
            raise HTTPException(status_code=503, detail=f"Model file not found: {MODEL_PATH}")
        try:
            from ultralytics import YOLO

            model = YOLO(str(MODEL_PATH))
        except Exception as exc:
            raise HTTPException(status_code=503, detail=f"Could not load model: {exc}") from exc
    return model


@app.get("/health")
def health():
    return {"status": "ok", "model_ready": MODEL_PATH.is_file()}


@app.post("/analyze")
async def analyze_video(background_tasks: BackgroundTasks, video: UploadFile = File(...),
                        background: bool = False, fast: bool = False, user=Depends(require_session)):
    suffix = Path(video.filename or "").suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Unsupported video format")

    temp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as temp:
            temp_path = Path(temp.name)
            size = 0
            while chunk := await video.read(1024 * 1024):
                size += len(chunk)
                if size > MAX_UPLOAD_BYTES:
                    raise HTTPException(status_code=413, detail="Video exceeds 500 MB")
                temp.write(chunk)

        name = video.filename or temp_path.name
        if background:
            response = enqueue_analysis(background_tasks, temp_path, name, user["username"], remove_video=True, fast=fast)
            temp_path = None
            return response
        return await run_in_threadpool(analyze_path, temp_path, name, fast=fast)
    finally:
        await video.close()
        if temp_path is not None:
            temp_path.unlink(missing_ok=True)


@app.post("/analyze-sample")
def analyze_sample_video(background_tasks: BackgroundTasks, background: bool = False,
                         user=Depends(require_session)):
    if not SAMPLE_VIDEO_PATH.is_file():
        raise HTTPException(status_code=404, detail="Sample video video_sidat1.mp4 was not found in the project folder")
    if background:
        return enqueue_analysis(background_tasks, SAMPLE_VIDEO_PATH, SAMPLE_VIDEO_PATH.name, user["username"])
    return analyze_path(SAMPLE_VIDEO_PATH, SAMPLE_VIDEO_PATH.name)


def enqueue_analysis(tasks, path, name, username, *, remove_video=False, fast=False):
    with jobs_lock:
        for key, job in list(analysis_jobs.items()):
            if job["status"] != "processing" and monotonic() - job["finished_at"] > 600:
                del analysis_jobs[key]
        if any(job["status"] == "processing" for job in analysis_jobs.values()):
            raise HTTPException(503, "Server sedang menganalisis video lain. Coba lagi setelah proses selesai.")
        if len(analysis_jobs) >= 8:
            del analysis_jobs[next(iter(analysis_jobs))]
        job_id = str(uuid4())
        analysis_jobs[job_id] = {"username": username, "status": "processing"}
    tasks.add_task(run_analysis_job, job_id, path, name, remove_video, fast)
    return JSONResponse({"job_id": job_id}, status_code=202)


def run_analysis_job(job_id, path, name, remove_video, fast):
    try:
        outcome = {"status": "done", "result": analyze_path(path, name, fast=fast)}
    except HTTPException as exc:
        outcome = {"status": "failed", "detail": exc.detail}
    except Exception:
        logger.exception("Video analysis job failed")
        outcome = {"status": "failed", "detail": "Server gagal memproses video ini."}
    finally:
        if remove_video:
            try:
                path.unlink(missing_ok=True)
            except OSError:
                logger.exception("Could not remove temporary analysis video")
    with jobs_lock:
        analysis_jobs[job_id].update(outcome, finished_at=monotonic())


@app.get("/analysis-jobs/{job_id}")
def get_analysis_job(job_id: str, user=Depends(require_session)):
    with jobs_lock:
        job = analysis_jobs.get(job_id)
        if job is None or job["username"] != user["username"]:
            raise HTTPException(404, "Proses analisis tidak lagi tersedia. Silakan mulai ulang analisis.")
        return {key: value for key, value in job.items() if key in ("status", "result", "detail")}


@app.get("/sample-video", dependencies=[Depends(require_session)])
def get_sample_video():
    if not SAMPLE_VIDEO_PATH.is_file():
        raise HTTPException(status_code=404, detail="Sample video video_sidat1.mp4 was not found in the project folder")
    return FileResponse(SAMPLE_VIDEO_PATH, media_type="video/mp4", filename=SAMPLE_VIDEO_PATH.name)


def mark_blue_band(frame, boxes):
    if not boxes:
        return
    mask = cv2.inRange(cv2.cvtColor(frame, cv2.COLOR_BGR2HSV), (77, 42, 85), (106, 150, 225))
    coordinates = [box["xyxy"] for box in boxes]
    matches = horizontal_band_matches(mask, coordinates)
    if len(matches) == 1:
        boxes[matches.pop()]["identity_marker"] = "cyan_band"


def horizontal_band_matches(mask, coordinates):
    _, _, stats, centers = cv2.connectedComponentsWithStats(mask)
    matches = set()
    for (_, _, width, height, area), (x, y) in zip(stats[1:], centers[1:]):
        # shortcut: this signature covers a visible cyan band; other markers need their own visual evidence.
        if min(width, height) < 4 or width < 2 * height or area < width * height * 0.25:
            continue
        candidates = []
        for index, (left, top, right, bottom) in enumerate(coordinates):
            size = max(right - left, bottom - top)
            if not 0.15 * size <= width <= 0.5 * size or height > 0.14 * size:
                continue
            # A horizontal band must line up with the axis of a mostly vertical head.
            if bottom - top < 1.2 * (right - left) or abs(x - (left + right) / 2) > 0.26 * size:
                continue
            distance = abs(y - (top + bottom) / 2) / size
            if 0.55 <= distance <= 1.35:
                candidates.append((distance, index))
        candidates.sort()
        if candidates and (len(candidates) == 1 or candidates[1][0] - candidates[0][0] >= 0.35):
            matches.add(candidates[0][1])
    return matches


def analyze_path(video_path: Path, video_name: str, *, fast: bool = False):
    # Both routes share one stateful tracker.
    if not analysis_lock.acquire(blocking=False):
        raise HTTPException(status_code=503, detail="Server sedang menganalisis video lain. Coba lagi setelah proses selesai.")
    try:
        return track_video(video_path, video_name, fast=fast)
    finally:
        analysis_lock.release()


def track_video(video_path: Path, video_name: str, *, fast: bool):
    detector = get_model()
    is_reference_sample = SAMPLE_VIDEO_PATH.is_file() and filecmp.cmp(video_path, SAMPLE_VIDEO_PATH, shallow=False)
    tracker_path = TRACKER_PATH if is_reference_sample or video_name.lower() == SAMPLE_VIDEO_PATH.name.lower() else UPLOAD_TRACKER_PATH
    image_size = 512 if tracker_path == TRACKER_PATH else 960
    capture = cv2.VideoCapture(str(video_path))
    if not capture.isOpened():
        raise HTTPException(status_code=400, detail="Could not read video")

    try:
        fps = capture.get(cv2.CAP_PROP_FPS) or 1
        frame_count = int(capture.get(cv2.CAP_PROP_FRAME_COUNT))
        tracking_fps = 6 if fast else 10
        track_step = max(1, round(fps / tracking_fps))
        output_step = max(1, round(fps / 4))
        if detector.predictor and hasattr(detector.predictor, "trackers"):
            detector.predictor.trackers = []
            detector.predictor.vid_path = [None]
        frames = []
        frame_index = 0
        next_output = 0
        while frame_index < frame_count:
            ok, frame = capture.read()
            if not ok:
                break
            result = detector.track(frame, persist=True, tracker=str(tracker_path), conf=0.05, iou=0.3, imgsz=image_size, verbose=False)[0]
            if frame_index >= next_output:
                boxes = []
                if result.boxes is not None:
                    for box in result.boxes:
                        class_id = int(box.cls[0])
                        boxes.append({
                            "class_id": class_id,
                            "class_name": result.names[class_id],
                            "confidence": round(float(box.conf[0]), 4),
                            "xyxy": [round(float(value), 1) for value in box.xyxy[0].tolist()],
                            "track_id": int(box.id[0]) if box.id is not None else None,
                        })
                if tracker_path == UPLOAD_TRACKER_PATH:
                    mark_blue_band(frame, boxes)
                thumbnail = encode_preview(frame, for_calibration=not frames)
                frames.append({"time_seconds": round(frame_index / fps, 2), "width": frame.shape[1], "height": frame.shape[0], "thumbnail": thumbnail, "detections": boxes})
                next_output += output_step
            if any(not capture.grab() for _ in range(track_step - 1)):
                break
            frame_index += track_step
        return {
            "video_name": video_name,
            "run_id": str(uuid4()),
            "is_reference_sample": is_reference_sample,
            "duration_seconds": round(frame_count / fps, 2),
            "sampled_frames": len(frames),
            "tracking_fps": tracking_fps,
            "frames": frames,
            "note": f"Visual ReID and motion tracking target {tracking_fps} frames per second; results are sampled at about 4 frames per second. Sample IDs are assigned consistently by each track's video-wide median head-box size.",
        }
    finally:
        capture.release()


def encode_preview(frame, *, for_calibration: bool) -> str | None:
    # The first frame doubles as the full-size ruler preview before playback.
    max_width, max_height, quality = (1280, 720, 88) if for_calibration else (160, 90, 55)
    height, width = frame.shape[:2]
    scale = min(max_width / width, max_height / height, 1)
    if scale < 1:
        frame = cv2.resize(frame, (max(1, round(width * scale)), max(1, round(height * scale))), interpolation=cv2.INTER_AREA)
    encoded, jpeg = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, quality])
    return base64.b64encode(jpeg).decode("ascii") if encoded else None


web_dir = os.getenv("SIDAT_WEB_DIR")
if web_dir:
    @app.get("/", include_in_schema=False)
    def web_entry():
        return FileResponse(Path(web_dir) / "index.html", headers={"Cache-Control": "no-cache"})

    app.mount("/", StaticFiles(directory=web_dir, html=True), name="sidatvision-web")
