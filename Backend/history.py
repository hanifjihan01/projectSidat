from uuid import UUID

from fastapi import APIRouter, Depends, Response
from psycopg.types.json import Jsonb
from pydantic import BaseModel, Field, model_validator

if __package__:
    from .auth import database, require_session
else:
    from auth import database, require_session

router = APIRouter(prefix="/analysis-history")


class FishMeasurement(BaseModel):
    trackId: int = Field(ge=0)
    confidence: float = Field(ge=0, le=1)
    lengthCm: float | None = Field(ge=0, allow_inf_nan=False)
    weightG: float | None = Field(ge=0, allow_inf_nan=False)


class CompletedAnalysis(BaseModel):
    id: UUID
    videoName: str = Field(min_length=1, max_length=255)
    fish: list[FishMeasurement] = Field(max_length=10000)

    @model_validator(mode="after")
    def unique_tracks(self):
        if len({fish.trackId for fish in self.fish}) != len(self.fish):
            raise ValueError("ID sidat harus unik dalam satu analisis.")
        return self


def ensure_history_table(connection):
    if connection.execute("SELECT to_regclass('sidat_analysis_history')").fetchone()[0]:
        return
    connection.execute("SELECT pg_advisory_xact_lock(721483250)")
    connection.execute("""
        CREATE TABLE IF NOT EXISTS sidat_analysis_history (
            user_id bigint NOT NULL REFERENCES sidat_auth_users(id) ON DELETE CASCADE,
            run_id uuid NOT NULL,
            completed_at timestamptz NOT NULL DEFAULT now(),
            video_name text NOT NULL,
            fish jsonb NOT NULL,
            PRIMARY KEY (user_id, run_id)
        )
    """)


def history_entry(row):
    run_id, completed_at, video_name, fish = row
    return {"id": run_id, "completedAt": completed_at, "videoName": video_name, "fish": fish}


@router.get("")
def list_history(response: Response, user=Depends(require_session)):
    response.headers["Cache-Control"] = "no-store"
    with database() as connection:
        ensure_history_table(connection)
        rows = connection.execute("""
            SELECT run_id, completed_at, video_name, fish FROM sidat_analysis_history
            WHERE user_id = (SELECT id FROM sidat_auth_users WHERE username = %s)
            ORDER BY completed_at DESC, run_id DESC
        """, (user["username"],)).fetchall()
    return [history_entry(row) for row in rows]


@router.post("")
def save_history(analysis: CompletedAnalysis, user=Depends(require_session)):
    with database() as connection:
        ensure_history_table(connection)
        connection.execute("""
            INSERT INTO sidat_analysis_history (user_id, run_id, video_name, fish)
            SELECT id, %s, %s, %s FROM sidat_auth_users WHERE username = %s
            ON CONFLICT (user_id, run_id) DO NOTHING
        """, (analysis.id, analysis.videoName, Jsonb([fish.model_dump() for fish in analysis.fish]), user["username"]))
        row = connection.execute("""
            SELECT run_id, completed_at, video_name, fish FROM sidat_analysis_history
            WHERE user_id = (SELECT id FROM sidat_auth_users WHERE username = %s) AND run_id = %s
        """, (user["username"], analysis.id)).fetchone()
    return history_entry(row)
